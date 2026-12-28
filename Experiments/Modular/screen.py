"""Compare candidate heads on centered 16 mm parts. Shared drive, motion and inertia."""
from concurrent.futures import ProcessPoolExecutor
import csv
from itertools import product
from simulate import ROOT, trial

PROFILES = [(8.8, 30), (8, 25), (7.5, 20), (8, 20), (9, 32), (7, 15), (8.5, 28), (9.2, 33)]

def test(job):
    profile, obj, mu = job
    r = trial(("mini", obj, 16, mu), profile=profile)
    return dict(valley=profile[0], flank=profile[1], object=obj, mu=mu,
                delivered=int(r["delivered"]), liftMm=r["peakLiftMm"],
                finalErrorMm=r["finalErrorMm"], penetrationMm=r["maxPenetrationMm"])

if __name__ == "__main__":
    with ProcessPoolExecutor(max_workers=5) as pool:
        rows = list(pool.map(test, product(PROFILES, ("box","cylinder","hex"), (.15,.65))))
    with (ROOT / 'screen.csv').open("w",newline="") as out:
        writer=csv.DictWriter(out,fieldnames=list(rows[0]),lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    for profile in PROFILES:
        part=[r for r in rows if (r["valley"],r["flank"])==profile]
        print(profile, [r['delivered'] for r in part],max(r["penetrationMm"] for r in part),
              [r["finalErrorMm"] for r in part])
