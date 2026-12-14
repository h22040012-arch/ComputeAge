"""Two local Gloo workers for train.py. PyTorch 2.x, including Windows CPU builds."""
import os
import socket
import torch
import torch.multiprocessing as mp
import train


def worker(rank, count, port):
    import sys
    os.environ.update(MASTER_ADDR="127.0.0.1", MASTER_PORT=str(port),
                      WORLD_SIZE=str(count), RANK=str(rank), LOCAL_RANK=str(rank),
                      LOCAL_WORLD_SIZE=str(count), USE_LIBUV="0")
    torch.set_num_threads(1)
    sys.argv = ["train.py", "--cpu"]
    train.main()


if __name__ == "__main__":
    if not torch.distributed.is_gloo_available():
        raise RuntimeError("Install a PyTorch build with Gloo support")
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    mp.spawn(worker, args=(2, port), nprocs=2, join=True)

