#!/usr/bin/env python3
"""Render three vertical AQVERO promo videos for social media."""
import asyncio, os, subprocess, textwrap
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import edge_tts

W, H = 720, 1280
OUT = Path("output")
WORK = Path("work")
OUT.mkdir(exist_ok=True)
WORK.mkdir(exist_ok=True)

FONT_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

VIDEOS = [
    {
        "name": "finance-master",
        "url": "aqvero.in/tools/finance-master/",
        "voice": "Need quick money calculations? AQVERO Finance Master brings everyday tools together — from GST and EMI to SIP, SWP, FD and RD. Get the numbers you need, right on your phone. Try it free at aqvero dot in.",
        "slides": [
            ("MONEY MATH,", "MADE SIMPLE.", "Everyday finance calculations on your phone.", ["GST", "EMI", "SIP", "SWP"]),
            ("ONE PLACE.", "MORE CLARITY.", "Explore tools for everyday money decisions.", ["FD", "RD", "LUMP SUM", "MORE"]),
            ("CALCULATE.", "UNDERSTAND.", "Quick tools. Clear results.", ["GST", "EMI", "RETURNS", "TOTALS"]),
            ("AQVERO", "FINANCE MASTER", "Try it free  •  aqvero.in/tools/finance-master/", ["OPEN TOOL", "CALCULATE", "ON YOUR PHONE"]),
        ],
    },
    {
        "name": "before-you-share",
        "url": "aqvero.in/tools/before-you-share/",
        "voice": "Before you share a screenshot, check what is visible. AQVERO Before You Share helps you spot sensitive details that could expose private information. Review first. Share with confidence. Try it free at aqvero dot in.",
        "slides": [
            ("WAIT.", "CHECK FIRST.", "A screenshot can reveal more than you think.", ["SCREENSHOTS", "DOCUMENTS", "PRIVATE DETAILS"]),
            ("SPOT WHAT'S", "SENSITIVE.", "Review visible information before sharing.", ["PERSONAL INFO", "ACCOUNT DETAILS", "IDENTIFIERS"]),
            ("PROTECT", "YOUR PRIVACY.", "Take a moment to review before you post or send.", ["REVIEW", "CHECK", "THEN SHARE"]),
            ("AQVERO", "BEFORE YOU SHARE", "Try it free  •  aqvero.in/tools/before-you-share/", ["CHECK FIRST", "SHARE SMARTER", "ON YOUR PHONE"]),
        ],
    },
    {
        "name": "pdf-suite",
        "url": "aqvero.in/tools/pdf-suite/",
        "voice": "PDF work on your phone, without the hassle. Use AQVERO PDF Suite to handle everyday PDF tasks in one place. Open the tool, choose what you need, and get it done. Try it free at aqvero dot in.",
        "slides": [
            ("PDF TASKS?", "ONE PLACE.", "Handle everyday PDF work from your phone.", ["PDF TOOLS", "QUICK WORKFLOW", "MOBILE READY"]),
            ("CHOOSE", "YOUR TASK.", "Open the suite and select the tool you need.", ["MERGE", "SPLIT", "COMPRESS", "CONVERT"]),
            ("LESS HASSLE.", "MORE DONE.", "A practical PDF toolkit, right in your browser.", ["OPEN", "WORK", "DOWNLOAD"]),
            ("AQVERO", "PDF SUITE", "Try it free  •  aqvero.in/tools/pdf-suite/", ["OPEN TOOL", "PDF WORK", "ON YOUR PHONE"]),
        ],
    },
]

def font(size, bold=False):
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REG, size)

def wrap(draw, text, fnt, max_width):
    words, lines, line = text.split(), [], ""
    for word in words:
        candidate = (line + " " + word).strip()
        if draw.textbbox((0,0), candidate, font=fnt)[2] <= max_width:
            line = candidate
        else:
            if line: lines.append(line)
            line = word
    if line: lines.append(line)
    return lines

def make_slide(path, title, subtitle, detail, chips, index, total):
    im = Image.new("RGB", (W,H))
    px = im.load()
    for y in range(H):
        t = y / H
        c1, c2 = (7, 17, 34), (8, 54, 70)
        c = tuple(int(c1[k]*(1-t)+c2[k]*t) for k in range(3))
        for x in range(W): px[x,y] = c
    d = ImageDraw.Draw(im, "RGBA")
    d.ellipse((450,-170,900,280), fill=(0,210,190,28))
    d.ellipse((-260,820,330,1430), fill=(30,180,210,22))
    d.rounded_rectangle((42,42,678,112), radius=28, fill=(255,255,255,18), outline=(120,220,225,80), width=2)
    d.text((68,62), "AQVERO", font=font(28,True), fill=(235,250,250))
    d.text((540,66), "EVERYTHING DIGITAL", font=font(13,True), fill=(150,220,220))
    d.rounded_rectangle((48,220,672,1000), radius=42, fill=(6,25,42,205), outline=(80,210,205,120), width=3)
    d.text((84,270), f"0{index+1}  /  0{total}", font=font(20,True), fill=(88,230,215))
    y = 365
    for line in title.split("|"):
        d.text((82,y), line, font=font(58,True), fill=(250,253,255), stroke_width=1)
        y += 78
    d.rounded_rectangle((82,y+22,638,y+28), radius=3, fill=(35,215,195,220))
    y += 75
    for line in wrap(d, subtitle, font(28,True), 540):
        d.text((84,y), line, font=font(28,True), fill=(115,235,220))
        y += 42
    y += 28
    for line in wrap(d, detail, font(22), 530):
        d.text((84,y), line, font=font(22), fill=(210,226,235))
        y += 34
    chip_y = 830
    chip_x = 84
    for chip in chips:
        f = font(17,True)
        tw = d.textbbox((0,0), chip, font=f)[2]
        cw = min(tw+34, 500)
        if chip_x+cw > 625:
            chip_x = 84
            chip_y += 58
        d.rounded_rectangle((chip_x,chip_y,chip_x+cw,chip_y+42), radius=18, fill=(10,115,120,115), outline=(85,225,210,130), width=1)
        d.text((chip_x+17,chip_y+10), chip, font=f, fill=(235,255,250))
        chip_x += cw+12
    d.text((84,1080), "FREE TOOLS  •  MOBILE FRIENDLY", font=font(19,True), fill=(155,205,215))
    d.text((84,1140), "aqvero.in", font=font(38,True), fill=(255,255,255))
    d.text((84,1215), "Explore. Create. Get things done.", font=font(16), fill=(145,180,195))
    im.save(path, quality=95)

async def make_voice(text, dest):
    communicate = edge_tts.Communicate(text, "en-IN-NeerjaNeural", rate="+4%", volume="+0%")
    await communicate.save(str(dest))

def run(cmd):
    subprocess.run(cmd, check=True)

def render_one(item):
    name = item["name"]
    slides = []
    for i, (title, subtitle, detail, chips) in enumerate(item["slides"]):
        p = WORK / f"{name}-{i}.png"
        make_slide(p, title, subtitle, detail, chips, i, len(item["slides"]))
        slides.append(p)
    audio = WORK / f"{name}.mp3"
    asyncio.run(make_voice(item["voice"], audio))
    # Estimate voice duration and distribute the video across the four scenes.
    probe = subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","default=noprint_wrappers=1:nokey=1",str(audio)], text=True)
    duration = float(probe.strip()) + 0.8
    seg_duration = duration / len(slides)
    segments = []
    for i, slide in enumerate(slides):
        seg = WORK / f"{name}-seg-{i}.mp4"
        frames = max(1, round(seg_duration*30))
        run(["ffmpeg","-y","-loglevel","error","-loop","1","-i",str(slide),
             "-vf",f"scale=800:1422,zoompan=z='min(zoom+0.00035,1.045)':d={frames}:s=720x1280:fps=30,format=yuv420p",
             "-frames:v",str(frames),"-c:v","libx264","-preset","veryfast","-crf","22",str(seg)])
        segments.append(seg)
    concat = WORK / f"{name}-concat.txt"
    concat.write_text("".join(f"file '{p.resolve()}'\n" for p in segments))
    silent = WORK / f"{name}-silent.mp4"
    run(["ffmpeg","-y","-loglevel","error","-f","concat","-safe","0","-i",str(concat),"-c","copy",str(silent)])
    target = OUT / f"aqvero-{name}.mp4"
    run(["ffmpeg","-y","-loglevel","error","-i",str(silent),"-i",str(audio),"-map","0:v:0","-map","1:a:0",
         "-c:v","copy","-c:a","aac","-b:a","160k","-shortest","-movflags","+faststart",str(target)])
    print(f"Rendered {target}")

if __name__ == "__main__":
    for video in VIDEOS:
        render_one(video)
