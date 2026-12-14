"""DDP smoke test, synthetic regression only. PyTorch 2.x.
GPU: sbatch J104.sbatch (edit for your site). CPU: torchrun --standalone --nproc-per-node=2 train.py --cpu
"""
import argparse
import os
import socket
import torch
import torch.distributed as dist
from torch.nn.parallel import DistributedDataParallel as DDP


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--cpu", action="store_true")
    parser.add_argument("--local-rank", "--local_rank", type=int)
    args = parser.parse_args()
    local_rank = int(os.environ["LOCAL_RANK"])
    if args.cpu:
        device = torch.device("cpu")
    else:
        if not torch.cuda.is_available() or local_rank >= torch.cuda.device_count():
            raise RuntimeError("Check CUDA visibility and --nproc-per-node")
        torch.cuda.set_device(local_rank)
        device = torch.device("cuda", local_rank)
    dist.init_process_group(backend="gloo" if args.cpu else "nccl", init_method="env://")
    try:
        rank, world = dist.get_rank(), dist.get_world_size()
        if local_rank == 0:
            print(f"host={socket.gethostname()} rank={rank} world={world} backend={dist.get_backend()}", flush=True)
        # Independent check that every rank joined the same group.
        count = torch.ones(1, dtype=torch.int64, device=device)
        dist.all_reduce(count)
        if count.item() != world:
            raise RuntimeError("all_reduce participant count mismatch")
        torch.manual_seed(42)
        model = DDP(torch.nn.Linear(32, 1).to(device), device_ids=None if args.cpu else [local_rank])
        optimizer = torch.optim.SGD(model.parameters(), lr=0.05)
        torch.manual_seed(1000 + rank)
        for step in range(1, 11):
            x = torch.randn(64, 32, device=device)
            y = x.mean(dim=1, keepdim=True)
            optimizer.zero_grad(set_to_none=True)
            loss = torch.nn.functional.mse_loss(model(x), y)
            loss.backward()
            optimizer.step()
            if step in (1, 5, 10):
                metric = loss.detach().clone()
                dist.all_reduce(metric, op=dist.ReduceOp.SUM)
                if not torch.isfinite(metric).item():
                    raise RuntimeError("non-finite MSE")
                if rank == 0:
                    print(f"step={step} global_batch={64 * world} mse={metric.item() / world:.6g}", flush=True)
        dist.barrier()
        if rank == 0:
            print(f"DDP smoke test passed, world_size={world}", flush=True)
    finally:
        dist.destroy_process_group()


if __name__ == "__main__":
    main()
