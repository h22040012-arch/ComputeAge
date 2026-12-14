"""Compute Age. Tiny decoder trained on synthetic job records. No network access.
Python 3.12 and PyTorch 2.7.1 CPU tested. Run 'python train_lm.py --help'.
"""
import argparse
import hashlib
import json
import math
import os
import struct
import time
from pathlib import Path

import torch
from torch import nn
from torch.nn import functional as F

WIDTH, HEADS, LAYERS, CONTEXT, VOCAB = 32, 4, 2, 40, 128
MICRO, ACCUM, TOTAL = 8, 2, 240
ACTIONS = {"PD": "queue", "R": "monitor", "CG": "wait", "F": "logs", "CD": "archive"}
FORMAT = "compute-age.decoder.v1"


class Block(nn.Module):
    def __init__(self):
        super().__init__()
        self.ln1, self.ln2 = nn.LayerNorm(WIDTH), nn.LayerNorm(WIDTH)
        self.qkv = nn.Linear(WIDTH, 3 * WIDTH)
        self.proj = nn.Linear(WIDTH, WIDTH)
        self.up = nn.Linear(WIDTH, 4 * WIDTH)
        self.down = nn.Linear(4 * WIDTH, WIDTH)

    def forward(self, x):
        b, t, _ = x.shape
        q, k, v = (a.reshape(b, t, HEADS, WIDTH // HEADS).transpose(1, 2)
                   for a in self.qkv(self.ln1(x)).chunk(3, -1))
        attn = F.scaled_dot_product_attention(q, k, v, is_causal=True)
        x = x + self.proj(attn.transpose(1, 2).reshape(b, t, WIDTH))
        return x + self.down(F.gelu(self.up(self.ln2(x)), approximate="tanh"))


class Decoder(nn.Module):
    def __init__(self):
        super().__init__()
        self.tok = nn.Embedding(VOCAB, WIDTH)
        self.pos = nn.Embedding(CONTEXT, WIDTH)
        self.blocks = nn.Sequential(*(Block() for _ in range(LAYERS)))
        self.norm = nn.LayerNorm(WIDTH)
        self.head = nn.Linear(WIDTH, VOCAB, bias=False)

    def forward(self, x):
        h = self.tok(x) + self.pos(torch.arange(x.size(1), device=x.device))
        return self.head(self.norm(self.blocks(h)))


def corpus(start, count):
    # Separate job ID ranges. Status is independent of job ID within each split.
    records = [f"job={job:04d} state={state} next={action}\n"
               for job in range(start, start + count) for state, action in ACTIONS.items()]
    data = torch.zeros((len(records), CONTEXT + 1), dtype=torch.long)
    for row, text in enumerate(records):
        seq = [1] + list(text.encode("ascii"))  # 1 = BOS, 0 = PAD, 10 = EOL
        data[row, :len(seq)] = torch.tensor(seq)
    return data, records


def loss_on(net, batch):
    scores = net(batch[:, :-1])
    return F.cross_entropy(scores.flatten(0, 1), batch[:, 1:].flatten(), ignore_index=0)


@torch.inference_mode()
def complete(net, prompt):
    ids = [1] + list(prompt.encode("ascii"))
    generated = []
    p_first = None
    for _ in range(min(12, CONTEXT + 1 - len(ids))):
        probs = torch.softmax(net(torch.tensor([ids]))[0, -1], dim=-1)
        token = int(probs.argmax())
        if p_first is None:
            p_first = float(probs[token])
        if token == 10:
            break
        generated.append(chr(token) if 32 <= token < 127 else "?")
        ids.append(token)
    return dict(prompt=prompt, output="".join(generated), first_probability=p_first)


def dump(obj):
    return json.dumps(obj, allow_nan=False, ensure_ascii=True, separators=(",", ":"))


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--out", type=Path, default=Path("run"))
    ap.add_argument("--resume", type=Path, help="Local checkpoint.pt created by this script")
    ap.add_argument("--stop-at", type=int, default=TOTAL, help="Stop after this optimizer step")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--lr", type=float, default=0.005, help="Peak LR")
    args = ap.parse_args()
    if not 1 <= args.stop_at <= TOTAL or not (0 < args.lr <= .1) or not 0 <= args.seed < 2**32:
        ap.error("Expected 1..240 steps, 0 < lr <= .1, uint32 seed")
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    torch.manual_seed(args.seed)
    rng = torch.Generator().manual_seed(args.seed + 1)
    train, lines = corpus(1000, 200)
    val, held = corpus(8000, 16)
    digest = hashlib.sha256("".join(lines + held).encode("ascii")).hexdigest()
    net = Decoder()
    opt = torch.optim.AdamW(net.parameters(), lr=args.lr, weight_decay=0.01, foreach=False)
    config = dict(format=FORMAT, seed=args.seed, layers=LAYERS, width=WIDTH, heads=HEADS,
                  context=CONTEXT, vocab=VOCAB, parameters=sum(p.numel() for p in net.parameters()),
                  lr=args.lr, batch_size=MICRO, accumulation=ACCUM, total=TOTAL,
                  train_rows=len(train), val_rows=len(val), data_sha256=digest,
                  torch=str(torch.__version__), device="cpu", dtype="float32")
    events = [dict(event="run", **config)]
    start = 0
    if args.resume:
        state = torch.load(args.resume, map_location="cpu", weights_only=True)
        if state["config"] != config:
            ap.error("Configuration, runtime or dataset changed. Use the same seed and lr.")
        net.load_state_dict(state["model"])
        opt.load_state_dict(state["optimizer"])
        rng.set_state(state["rng"])
        torch.set_rng_state(state["torch_rng"])
        start = state["step"]
        if args.stop_at <= start:
            ap.error("stop-at must exceed the checkpoint step")
        events = state["events"] + [dict(event="resume", step=start)]
    args.out.mkdir(parents=True, exist_ok=False)
    (args.out / "train.txt").write_bytes("".join(lines).encode("ascii"))
    (args.out / "validation.txt").write_bytes("".join(held).encode("ascii"))
    with (args.out / "train.jsonl").open("x", encoding="utf-8", newline="\n") as log:
        for e in events:
            print(dump(e), file=log)
        for step in range(start + 1, args.stop_at + 1):
            net.train()
            t0 = time.perf_counter()
            lr = args.lr * (step / 12 if step <= 12 else
                            .1 + .45 * (1 + math.cos(math.pi * (step - 12) / (TOTAL - 12))))
            for group in opt.param_groups:
                group["lr"] = lr
            opt.zero_grad(set_to_none=True)
            tokens, total_loss = 0, 0.0
            batches = [train[torch.randint(len(train), (MICRO,), generator=rng)] for _ in range(ACCUM)]
            counts = [int(batch[:, 1:].count_nonzero()) for batch in batches]
            tokens = sum(counts)
            for batch, count in zip(batches, counts):
                loss = loss_on(net, batch) * (count / tokens)
                loss.backward()
                total_loss += loss.item()
            norm = nn.utils.clip_grad_norm_(net.parameters(), 1., error_if_nonfinite=True)
            opt.step()
            seconds = time.perf_counter() - t0
            metric = dict(event="step", step=step, loss=total_loss, lr=lr, grad_norm=norm.item(),
                          tokens=tokens, tokens_per_s=tokens / seconds)
            if step == 1 or step % 20 == 0 or step == args.stop_at:
                net.eval()
                with torch.inference_mode():
                    metric["val_loss"] = float(loss_on(net, val))
                print(dump(metric), flush=True)
            events.append(metric)
            print(dump(metric), file=log, flush=True)
            if step % 60 == 0 or step == args.stop_at:
                data = dict(model=net.state_dict(), optimizer=opt.state_dict(), rng=rng.get_state(),
                            torch_rng=torch.get_rng_state(), step=step, config=config, events=events)
                tmp = args.out / "checkpoint.tmp"
                torch.save(data, tmp)
                os.replace(tmp, args.out / "checkpoint.pt")
    net.eval()
    tests = [complete(net, f"job=8024 state={status} next=") for status in ACTIONS]
    weights = {k: p.detach().flatten().tolist() for k, p in net.state_dict().items()}
    sha = hashlib.sha256(b"".join(struct.pack(f"<{len(v)}f", *v) for v in weights.values())).hexdigest()
    artifact = dict(format=FORMAT, config=config, step=args.stop_at, tensors=weights,
                    sha256=sha, samples=tests, trace=events)
    (args.out / "decoder.json").write_bytes(dump(artifact).encode("utf-8"))
    print(dump(dict(event="export", step=args.stop_at, sha256=sha, samples=tests)))


if __name__ == "__main__":
    main()
