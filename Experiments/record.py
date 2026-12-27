"""Recompute each saved trial and package the trajectories for offline inspection."""
import csv, json, gzip
from pathlib import Path
from dataclasses import asdict
from concurrent.futures import ProcessPoolExecutor
from run import Config, simulate

def record(row):
    cfg = Config(**{k: type(default)(row[k]) for k,default in asdict(Config()).items()})
    replay = simulate(cfg,True)
    for k in ['pickup','lost','arrived','delivered']:
        if replay['result'][k] != int(row[k]):
            raise ArithmeticError(f"Mismatch at {cfg} for {k}")
    return replay

def main():
    rows=[]
    for file in ['trials','checks','sensitivity']:
        with open(file+'.csv',newline='') as f:
            rows.extend(csv.DictReader(f))
    with ProcessPoolExecutor(max_workers=4) as pool:
        runs=list(pool.map(record,rows))
    payload=json.dumps(runs,separators=(',',':')).encode()
    Path('runs.json.gz').write_bytes(gzip.compress(payload,compresslevel=6,mtime=0))
    print(len(runs),'recorded trials, every count verified')

if __name__ == '__main__':
    main()
