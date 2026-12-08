"""Kept for docs/SKILL-ICONS.md rule 28: the pose script grew hands + body + weapons and now lives in scripts/art/pose.py.
Same command line: blender --background --python scripts/art/hand_pose.py -- <pose.json> <out.png> [--color]"""
import runpy
from pathlib import Path

runpy.run_path(str(Path(__file__).with_name("pose.py")), run_name="__main__")
