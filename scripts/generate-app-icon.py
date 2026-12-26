#!/usr/bin/env python3
"""Compatibility entry point for the SVG-based Tauri icon generator."""
from pathlib import Path
import subprocess

subprocess.run(["node", str(Path(__file__).with_suffix(".mjs"))], check=True)
