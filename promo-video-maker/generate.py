#!/usr/bin/env python3
"""Render premium vertical AQVERO promos around genuine product screenshots."""
import asyncio, subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import edge_tts

W, H = 1080, 1920
ROOT = Path("promo-video-maker")
CAP = ROOT / "captures"
OUT = Path("output")
WORK = Path("work")
OUT.mkdir(exist_ok=True)
WORK.mkdir(exist_ok=True)
FONT_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

VIDEOS = [
 {"name":"finance-master","screens":["finance-1.png","finance-2.png","finance-3.png","finance-1.png"],
  "voice":"Everyday money decisions deserve more clarity. Meet AQVERO Finance Master: a practical collection of calculators in one place. Work out GST, explore loan repayments, estimate SIP growth and compare everyday scenarios. Choose the calculator you need, enter your numbers and understand the result. No complicated setup. Just useful calculations, right in your browser. Explore Finance Master free on AQVERO dot in.",
  "scenes":[("MONEY QUESTIONS.","CLEARER ANSWERS.","Everyday finance, brought together.","GST  •  EMI  •  SIP"),("GST, WITHOUT","THE GUESSWORK.","Enter an amount and see the tax breakdown.","QUICK CALCULATIONS"),("PLAN THE","BIGGER PICTURE.","Explore SIP and other money projections.","ONE FINANCE TOOLKIT"),("MAKE THE","NEXT MOVE CLEARER.","Explore Finance Master free.","AQVERO.IN / FINANCE-MASTER")]},
 {"name":"before-you-share","screens":["privacy-1.png","privacy-2.png","privacy-3.png","privacy-2.png"],
  "voice":"A screenshot can reveal more than you intended: a phone number, an email address or an account detail. Before you post or send it, take a moment to review. AQVERO Before You Share lets you choose an image, cover sensitive areas with solid masks and export a separate redacted copy. Your image is processed in your browser. Review carefully, then share with more confidence. Try it free on AQVERO dot in.",
  "scenes":[("YOUR SCREENSHOT","SAYS A LOT.","Check what is visible before you share.","PAUSE  •  REVIEW"),("COVER THE","PRIVATE DETAILS.","Drag over the information you want hidden.","MANUAL REDACTION"),("REVIEW IT.","THEN EXPORT.","Download a separate redacted copy.","YOUR IMAGE STAYS IN YOUR BROWSER"),("SHARE WITH","MORE CONFIDENCE.","Before You Share. Free on AQVERO.","AQVERO.IN / BEFORE-YOU-SHARE")]},
 {"name":"pdf-suite","screens":["pdf-1.png","pdf-2.png","pdf-3.png","pdf-1.png"],
  "voice":"PDF tasks should not turn into a long search for the right tool. AQVERO PDF Suite brings everyday document actions together in one browser workspace. Merge files, split pages, add page numbers, rotate documents, create PDFs from images and apply watermarks. Choose the task, add your file and follow the steps on screen. Your files are processed in your browser. Get more document work done with AQVERO PDF Suite, free to explore.",
  "scenes":[("PDF WORK.","ONE WORKSPACE.","Everyday document tools, together.","MERGE  •  SPLIT  •  CONVERT"),("CHOOSE THE","TASK YOU NEED.","Switch between practical PDF actions.","SIMPLE TOOL SELECTOR"),("MAKE THE","DOCUMENT YOURS.","Add watermarks and organise pages.","BROWSER-BASED WORKFLOW"),("LESS PDF","FUSS. MORE DONE.","Explore PDF Suite free on AQVERO.","AQVERO.IN / PDF-SUITE")]}
]

def font(size,bold=False):
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REG,size)

def rounded_mask(size,radius):
    mask=Image.new("L",size,0)
    ImageDraw.Draw(mask).rounded_rectangle((0,0,size[0]-1,size[1]-1),radius,fill=255)
    return mask

def make_scene(path,screenshot,title1,title2,detail,kicker,index,total):
    im=Image.new("RGB",(W,H))
    pix=im.load()
    top,bottom=(5,12,27),(7,35,48)
    for y in range(H):
        t=y/(H-1)
        c=tuple(int(top[k]*(1-t)+bottom[k]*t) for k in range(3))
        for x in range(W): pix[x,y]=c
    glow=Image.new("RGBA",(W,H),(0,0,0,0))
    gd=ImageDraw.Draw(glow)
    gd.ellipse((610,160,1390,940),fill=(35,210,200,32))
    gd.ellipse((-420,920,360,1700),fill=(36,135,190,24))
    im=Image.alpha_composite(im.convert("RGBA"),glow.filter(ImageFilter.GaussianBlur(100)))
    d=ImageDraw.Draw(im,"RGBA")
    d.text((72,68),"AQVERO",font=font(34,True),fill=(245,252,255,255))
    d.text((285,81),"EVERYTHING DIGITAL. ONE PLATFORM.",font=font(16,True),fill=(130,190,198,255))
    d.rounded_rectangle((72,142,250,151),radius=5,fill=(88,230,213,230))
    d.text((72,188),f"PRODUCT SPOTLIGHT  /  0{index+1}",font=font(17,True),fill=(88,230,213,255))
    d.text((72,235),title1,font=font(62,True),fill=(250,252,255,255))
    d.text((72,316),title2,font=font(62,True),fill=(88,230,213,255))
    d.text((74,405),detail,font=font(23),fill=(202,218,230,255))
    shot=Image.open(screenshot).convert("RGB")
    screen_w,screen_h=760,1260
    ratio=min(screen_w/shot.width,screen_h/shot.height)
    resized=shot.resize((int(shot.width*ratio),int(shot.height*ratio)),Image.Resampling.LANCZOS)
    screen=Image.new("RGB",(screen_w,screen_h),"#0b1422")
    screen.paste(resized,((screen_w-resized.width)//2,(screen_h-resized.height)//2))
    frame_x,frame_y,frame_w,frame_h=145,455,790,1320
    shadow=Image.new("RGBA",(W,H),(0,0,0,0))
    ImageDraw.Draw(shadow).rounded_rectangle((frame_x-12,frame_y+18,frame_x+frame_w+12,frame_y+frame_h+18),radius=58,fill=(0,0,0,145))
    im=Image.alpha_composite(im,shadow.filter(ImageFilter.GaussianBlur(28)))
    d=ImageDraw.Draw(im,"RGBA")
    d.rounded_rectangle((frame_x,frame_y,frame_x+frame_w,frame_y+frame_h),radius=58,fill=(15,22,35,255),outline=(130,160,180,190),width=3)
    sx,sy=frame_x+15,frame_y+18
    im.paste(screen,(sx,sy),rounded_mask((screen_w,screen_h),34))
    d=ImageDraw.Draw(im,"RGBA")
    d.rounded_rectangle((frame_x+330,frame_y+7,frame_x+460,frame_y+13),radius=4,fill=(110,125,145,220))
    d.rounded_rectangle((72,1790,1008,1888),radius=24,fill=(9,22,37,248),outline=(88,230,213,120),width=2)
    d.text((105,1812),kicker,font=font(20,True),fill=(240,248,252,255))
    d.text((105,1849),"aqvero.in",font=font(20),fill=(88,230,213,255))
    d.text((915,1830),f"{index+1:02d}/{total:02d}",font=font(18,True),fill=(165,190,205,255))
    im.convert("RGB").save(path,quality=96)

async def make_voice(text,dest):
    # TTS can occasionally close a connection under load; retry and keep a male-voice fallback.
    last_error=None
    for voice in ("en-IN-PrabhatNeural","en-US-GuyNeural"):
        for attempt in range(3):
            try:
                communicate=edge_tts.Communicate(text,voice,rate="+0%",volume="+0%")
                await communicate.save(str(dest))
                if dest.exists() and dest.stat().st_size > 12000:
                    return
                raise RuntimeError("Narration audio was unexpectedly empty.")
            except Exception as exc:
                last_error=exc
                await asyncio.sleep(2 + attempt * 3)
    raise RuntimeError(f"Unable to generate narration after retries: {last_error}")

def run(cmd):
    subprocess.run(cmd,check=True)

def render_one(item):
    name=item["name"]
    stills=[]
    for i,screen_name in enumerate(item["screens"]):
        source=CAP/screen_name
        if not source.exists():
            raise FileNotFoundError(f"Required genuine product screenshot is missing: {source}")
        scene=WORK/f"{name}-{i}.png"
        make_scene(scene,source,*item["scenes"][i],i,len(item["screens"]))
        stills.append(scene)
    audio=WORK/f"{name}.mp3"
    asyncio.run(make_voice(item["voice"],audio))
    duration=float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","default=noprint_wrappers=1:nokey=1",str(audio)],text=True).strip())
    total=duration+0.8
    seg_duration=total/len(stills)
    segments=[]
    for i,still in enumerate(stills):
        seg=WORK/f"{name}-seg-{i}.mp4"
        frames=max(1,round(seg_duration*30))
        run(["ffmpeg","-y","-loglevel","error","-loop","1","-i",str(still),
             "-vf",f"zoompan=z='min(zoom+0.00022,1.035)':d={frames}:s={W}x{H}:fps=30,format=yuv420p",
             "-frames:v",str(frames),"-c:v","libx264","-preset","medium","-crf","18","-pix_fmt","yuv420p",str(seg)])
        segments.append(seg)
    concat=WORK/f"{name}-concat.txt"
    concat.write_text("".join(f"file '{p.resolve()}'\n" for p in segments))
    silent=WORK/f"{name}-silent.mp4"
    run(["ffmpeg","-y","-loglevel","error","-f","concat","-safe","0","-i",str(concat),"-c","copy",str(silent)])
    target=OUT/f"aqvero-{name}.mp4"
    run(["ffmpeg","-y","-loglevel","error","-i",str(silent),"-i",str(audio),"-map","0:v:0","-map","1:a:0",
         "-c:v","copy","-c:a","aac","-b:a","192k","-shortest","-movflags","+faststart",str(target)])
    print(f"Rendered {target} ({duration:.1f}s narration)")

if __name__=="__main__":
    for video in VIDEOS: render_one(video)
