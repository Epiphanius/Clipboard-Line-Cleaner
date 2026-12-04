#!/usr/bin/env python3
"""
Append cleaned clipboard text (from Clipboard Line Cleaner stdin or Wayland/X11 clipboard)
into a closed CherryTree SQLite (.ctb) database node.

Usage:
  clip-to-cherrytree.py                   # Appends to the top-level node
  clip-to-cherrytree.py -n "Notes"        # Appends to the node named "Notes"
  clip-to-cherrytree.py "Notes"           # Positional node name also supported
  clip-to-cherrytree.py -f ~/notes.ctb    # Uses a custom .ctb file path
"""

import argparse
import sqlite3
import subprocess
import sys
import xml.etree.ElementTree as ET
from datetime import datetime
from pathlib import Path

# Set this to your CherryTree (.ctb) notebook before using:
DEFAULT_DB = Path("/path/to/your/cherrytree.ctb")


def notify(title: str, message: str, urgency: str = "normal"):
    subprocess.run(
        ["notify-send", "-u", urgency, "-a", "CherryTree Clip", title, message],
        check=False,
    )


def abort(message: str):
    notify("CherryTree Append Failed", message, urgency="critical")
    sys.exit(message)


def get_input_text() -> str:
    # 1. Prefer stdin piped from Clipboard Line Cleaner (respects "Clean text before running")
    if not sys.stdin.isatty():
        piped = sys.stdin.read()
        if piped.strip():
            return piped.rstrip("\r\n")

    # 2. Fallback to Wayland / X11 clipboard when launched standalone
    for cmd in (["wl-paste", "--no-newline"], ["xclip", "-o", "-selection", "clipboard"]):
        try:
            result = subprocess.run(cmd, capture_output=True, text=True, check=False)
            if result.returncode == 0 and result.stdout.strip():
                return result.stdout
        except FileNotFoundError:
            continue

    abort("No text received on stdin and clipboard is empty.")
    return ""


def resolve_target_node(cursor: sqlite3.Cursor, node_name: str | None):
    if node_name:
        cursor.execute(
            "SELECT node_id, name, txt, syntax FROM node WHERE name = ? LIMIT 1",
            (node_name,),
        )
        row = cursor.fetchone()
        if not row:
            abort(f"Node '{node_name}' not found in database.")
        return row

    # Default: resolve the top-level root node (father_id = 0, lowest sequence)
    cursor.execute(
        """
        SELECT n.node_id, n.name, n.txt, n.syntax
        FROM node n
        JOIN children c ON n.node_id = c.node_id
        WHERE c.father_id = 0
        ORDER BY c.sequence ASC
        LIMIT 1
        """
    )
    row = cursor.fetchone()
    if not row:
        cursor.execute("SELECT node_id, name, txt, syntax FROM node ORDER BY node_id ASC LIMIT 1")
        row = cursor.fetchone()
    if not row:
        abort("No nodes found in CherryTree database.")
    return row


def append_to_ctb(db_path: Path, node_name: str | None):
    if str(db_path) == "/path/to/your/cherrytree.ctb":
        abort("Please configure DEFAULT_DB in clip-to-cherrytree.py first (or pass -f /path/to/file.ctb).")

    is_running = subprocess.run(["pgrep", "-x", "cherrytree"], capture_output=True).returncode == 0
    if is_running:
        abort("CherryTree is currently open. Close it first to avoid database corruption.")

    if not db_path.exists():
        abort(f"Database not found: {db_path}")

    clip_text = get_input_text()
    timestamp = datetime.now().strftime("%d.%m.%Y %H:%M")
    entry = f"[{timestamp}]\n{clip_text}"

    with sqlite3.connect(db_path) as conn:
        cursor = conn.cursor()
        node_id, resolved_name, current_txt, syntax = resolve_target_node(cursor, node_name)

        if syntax == "custom-colors":
            root = ET.fromstring(current_txt) if current_txt else ET.Element("node")
            has_existing_text = any((el.text or "").strip() for el in root.findall("rich_text"))
            new_block = ET.SubElement(root, "rich_text")
            new_block.text = f"\n\n{entry}" if has_existing_text else entry
            updated_txt = ET.tostring(root, encoding="unicode")
        else:
            updated_txt = f"{current_txt}\n\n{entry}" if current_txt else entry

        now_ts = int(datetime.now().timestamp())
        cursor.execute(
            "UPDATE node SET txt = ?, ts_lastsave = ? WHERE node_id = ?",
            (updated_txt, now_ts, node_id),
        )
        conn.commit()

    msg = f"Appended clipboard to '{resolved_name}'."
    notify("CherryTree Updated", msg)
    print(msg)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Append stdin or clipboard text to a closed CherryTree .ctb node."
    )
    parser.add_argument(
        "node",
        nargs="?",
        default=None,
        help="Target node name (omit to append to the top-level node)",
    )
    parser.add_argument(
        "-n",
        "--node",
        dest="node_opt",
        default=None,
        help="Target node name (alternative flag form)",
    )
    parser.add_argument(
        "-f",
        "--file",
        default=str(DEFAULT_DB),
        help="Path to CherryTree .ctb file",
    )
    args = parser.parse_args()

    target_node = args.node_opt if args.node_opt is not None else args.node
    append_to_ctb(Path(args.file).expanduser(), target_node)
