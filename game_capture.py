"""Read PresentMon frame events from a local-only Windows named pipe."""
import collections
import csv
import hashlib
import math
import os
import secrets
import threading
import time
from pathlib import Path
import win32pipe
import win32file
import win32api
import pywintypes
from flask import jsonify,request

PIPE = r"\\.\pipe\PCStats-" + secrets.token_hex(12) + ".csv"
DIGEST = "b2a706bc6ad475749e3b7e3409263aa1e6906d45bdcf993f6dbc0f660188f1af"
binary = Path(__file__).resolve().parent / "tools" / "PresentMon.exe"
lock = threading.Lock()
frames = {}
status = "Start FPS capture on the PC"
ignored = {"dwm.exe","explorer.exe","shellexperiencehost.exe","startmenuexperiencehost.exe","<unknown>"}


def capture():
    global status
    while True:
        handle = win32pipe.CreateNamedPipe(PIPE,win32pipe.PIPE_ACCESS_INBOUND,
            win32pipe.PIPE_TYPE_BYTE | win32pipe.PIPE_WAIT | 8,1,65536,65536,0,None)
        try:
            win32pipe.ConnectNamedPipe(handle,None)
            status = "Listening for frames"
            pending = b""
            header = None
            last_clean = 0
            while True:
                _,chunk=win32file.ReadFile(handle,65536)
                lines=(pending+chunk).split(b"\n");pending=lines.pop()
                for line in lines:
                    row=next(csv.reader([line.decode("utf-8-sig","replace").strip()]),[])
                    if not row: continue
                    if row[0]=="Application":
                        header={v.lower():i for i,v in enumerate(row)}
                        continue
                    if not header: continue
                    try:
                        name=row[header["application"]]
                        if name.lower() in ignored: continue
                        interval=float(row[header["msbetweenpresents"]])
                        stamp=float(row[header["timeinseconds"]])
                        if not 0<interval<10000 or not math.isfinite(stamp):continue
                        proc=row[header["processid"]]
                        chain=row[header["swapchainaddress"]]
                    except (KeyError,IndexError,ValueError):continue
                    now=time.monotonic()
                    with lock:
                        k=(proc,name,chain)
                        q=frames.setdefault(k,collections.deque(maxlen=90000))
                        q.append((stamp,interval,now))
                        while q and stamp-q[0][0]>61:q.popleft()
                        if now-last_clean>10:
                            for key in list(frames):
                                if now-frames[key][-1][2]>65:del frames[key]
                            last_clean=now
        except pywintypes.error:
            pass
        finally:
            status="Capture stopped · start FPS capture on the PC"
            win32file.CloseHandle(handle)


def report(selected):
    now=time.monotonic()
    with lock:
        active={k:q for k,q in frames.items() if now-q[-1][2]<6}
        names={k[0]:k[1] for k in active}
        chosen=[k for k in active if selected in ("auto",k[0])]
        def rank(k):
            browser=k[1].lower() in {"chrome.exe","msedge.exe","firefox.exe","discord.exe","steamwebhelper.exe"}
            return (not browser,len(active[k]))
        key=max(chosen,key=rank) if chosen else None
        data=list(active[key]) if key else []
    result=dict(status=status,apps=names,process=key[1] if key else None,fps=None,low=None,ms=None,history=[])
    if not data:return result
    end=data[-1][0]
    values=[ms for t,ms,_ in data if end-t<=60]
    current=[ms for t,ms,_ in data if end-t<=1]
    n=max(1,math.ceil(len(values)*.01))
    result.update(fps=1000*len(current)/sum(current),low=1000*n/sum(sorted(values,reverse=True)[:n]),ms=current[-1])
    buckets={}
    for t,ms,_ in data:
        group=buckets.setdefault(int(t),[]);group.append(ms)
    result["history"]=[dict(t=k,fps=1000*len(v)/sum(v),ms=max(v)) for k,v in sorted(buckets.items())]
    return result


def register_game(app):
    @app.get("/api/game")
    def game():return jsonify(report(request.args.get("pid","auto")))
    @app.get("/api/capture-local")
    def local_config():
        from desktop_apps import local
        if not local():return "",403
        return jsonify(pipe=PIPE,digest=DIGEST)

