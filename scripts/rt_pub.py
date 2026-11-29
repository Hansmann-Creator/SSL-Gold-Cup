#!/usr/bin/env python3
"""Real-time channel: publish data files to ntfy.sh the moment they change (before the GitHub Pages deploy).

Every message is signed (ECDSA P-256, key derived from the repo secret RT_SEED); the app only accepts messages
whose signature matches the public key in rt.json. Without RT_SEED this script does nothing (feature off).

  rt_pub.py key            -> write rt.json {topic, key} from RT_SEED (public key only), print 'changed' if new
  rt_pub.py results.json   -> publish the file (gzip + base64, signed) to https://ntfy.sh/<topic>
"""
import os, sys, json, gzip, base64, hashlib, time, urllib.request
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature

ROOT = os.path.join(os.path.dirname(__file__), "..")
TOPIC = "sslgc26-bf034998afec"
SEED = os.environ.get("RT_SEED", "").strip()
N = 0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551   # P-256 group order


def key():
    d = int.from_bytes(hashlib.sha256(("ssl-gold-cup-rt|" + SEED).encode()).digest(), "big") % (N - 1) + 1
    return ec.derive_private_key(d, ec.SECP256R1())


def pub_b64(k):
    return base64.b64encode(k.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)).decode()


def sign(k, text):
    r, s = decode_dss_signature(k.sign(text.encode(), ec.ECDSA(hashes.SHA256())))
    return base64.b64encode(r.to_bytes(32, "big") + s.to_bytes(32, "big")).decode()


def main():
    if not SEED:
        print("rt: RT_SEED not set, skipping"); return
    k = key()
    if sys.argv[1] == "key":
        out = {"topic": TOPIC, "key": pub_b64(k), "srv": "https://ntfy.sh"}
        p = os.path.join(ROOT, "rt.json")
        try: old = json.load(open(p))
        except Exception: old = None
        if old != out:
            json.dump(out, open(p, "w"), separators=(",", ":")); print("changed")
        else: print("same")
        return
    for name in sys.argv[1:]:
        raw = json.dumps(json.load(open(os.path.join(ROOT, name))), separators=(",", ":"), ensure_ascii=False).encode()
        z = base64.b64encode(gzip.compress(raw, 9, mtime=0)).decode()
        f, t = os.path.splitext(os.path.basename(name))[0], int(time.time())
        msg = json.dumps({"v": 1, "f": f, "t": t, "z": z, "s": sign(k, f"{f}|{t}|{z}")}, separators=(",", ":"))
        if len(msg) > 4000:
            print(f"rt: {name} too big for one message ({len(msg)} bytes), skipped"); continue
        req = urllib.request.Request(f"https://ntfy.sh/{TOPIC}", data=msg.encode(), method="POST", headers={"Title": f"{f} {t}"})
        try:
            with urllib.request.urlopen(req, timeout=10) as r: print(f"rt: published {name} ({len(msg)} bytes) -> {r.status}")
        except Exception as e:
            print(f"rt: publish failed for {name}: {e}")


if __name__ == "__main__":
    main()
