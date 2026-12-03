"""Desktop Shell inventory. The client can select only server-enumerated items."""
import base64
import hashlib
import hmac
import io
import os
import secrets
import threading
import time
from pathlib import Path
from flask import jsonify, request, session, abort, make_response
import pythoncom
import win32com.client
import win32gui
import win32ui
import win32con
from PIL import Image
from win32com.shell import shell, shellcon

lock = threading.Lock()
catalog = {}
updated = 0
pin = secrets.token_hex(4)
bad = []


def icon(path):
    handle = None
    dc = bmp = None
    try:
        _, info = shell.SHGetFileInfo(path, 0, shellcon.SHGFI_ICON | shellcon.SHGFI_LARGEICON)
        handle = info[0]
        dc = win32ui.CreateDCFromHandle(win32gui.CreateCompatibleDC(0))
        bmp = win32ui.CreateBitmap()

        screen = win32gui.GetDC(0)
        try:
            bmp.CreateCompatibleBitmap(win32ui.CreateDCFromHandle(screen),32,32)
        finally:
            win32gui.ReleaseDC(0,screen)
        old = dc.SelectObject(bmp)
        win32gui.DrawIconEx(dc.GetSafeHdc(),0,0,handle,32,32,0,0,win32con.DI_NORMAL)
        raw = bmp.GetBitmapBits(True)
        dc.SelectObject(old)
        image = Image.frombytes("RGBA",(32,32),raw,"raw","BGRA",0,-1)
        if not image.getchannel("A").getbbox():
            image.putalpha(255)
        out = io.BytesIO()
        image.save(out,"PNG")
        return "data:image/png;base64,"+base64.b64encode(out.getvalue()).decode()
    except Exception:
        return None
    finally:
        if dc: dc.DeleteDC()
        if bmp: win32gui.DeleteObject(bmp.GetHandle())
        if handle: win32gui.DestroyIcon(handle)


def inventory(force=False):
    global catalog, updated
    with lock:
        if not force and time.monotonic()-updated<60 and catalog:
            return
        pythoncom.CoInitialize()
        try:
            desk = win32com.client.Dispatch("Shell.Application").NameSpace(0)
            items = {}
            for item in desk.Items():
                path = str(item.Path)
                if Path(path).name.lower()=="desktop.ini":
                    continue
                key = hashlib.sha256(path.encode()).hexdigest()[:24]
                previous = catalog.get(key,{})
                items[key] = dict(name=str(item.Name),path=path,icon=previous.get("icon") or icon(path))
            catalog,updated = items,time.monotonic()
        finally:
            pythoncom.CoUninitialize()


def local():
    return request.remote_addr in ("127.0.0.1","::1") and request.host.split(":")[0] in ("localhost","127.0.0.1")


def register_desktop(app):
    app.secret_key = secrets.token_bytes(32)
    app.config.update(SESSION_COOKIE_SAMESITE="Strict",SESSION_COOKIE_HTTPONLY=True)
    @app.get("/pair")
    def pairing():
        if not local(): abort(403)
        return make_response("Apps pairing code: "+pin,200,{"Content-Type":"text/plain","Cache-Control":"no-store"})
    @app.post("/api/pair")
    def pair():
        if request.headers.get("Origin")!=request.host_url.rstrip("/") or not request.is_json: abort(403)
        with lock:
            bad[:]=[t for t in bad if time.monotonic()-t<60]
            if len(bad)>=10: abort(429)
            if not hmac.compare_digest(str(request.json.get("code","")),pin):
                bad.append(time.monotonic());abort(403)
        session["paired"]=True
        return "",204
    @app.get("/api/apps")
    def apps():
        inventory(request.args.get("refresh")=="1")
        return jsonify(paired=bool(session.get("paired") or local()),items=[{"id":k,"name":v["name"],"icon":v["icon"]} for k,v in catalog.items()])
    @app.post("/api/apps/<key>")
    def launch(key):
        if request.headers.get("Origin")!=request.host_url.rstrip("/") or not (session.get("paired") or local()): abort(403)
        inventory()
        item=catalog.get(key)
        if not item: abort(404)
        path=item["path"]
        if path.startswith("::"):
            os.startfile("shell:"+path)
        else:
            if not Path(path).exists(): abort(404)
            os.startfile(path)
        return "",204

