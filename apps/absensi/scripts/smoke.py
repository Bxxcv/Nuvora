"""Run after npm run build. Uses an ephemeral local HTTP server; no external calls."""
import http.server, threading, functools, os, json, io
from PIL import Image, ImageChops, ImageStat
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT = Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
    def do_GET(self):
        if self.path == '/api/attendance':
            self.send_response(200); self.send_header('Content-Type','application/json'); self.end_headers(); self.wfile.write(b'{"enabled":false}'); return
        try: super().do_GET()
        except (BrokenPipeError, ConnectionResetError): pass  # Expected when the offline test cancels a request.
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=srv.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{srv.server_port}'
try:
 with sync_playwright() as p:
    browser=p.chromium.launch(args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    ctx=browser.new_context(viewport={'width':1440,'height':1000},geolocation={'latitude':-6.2242,'longitude':106.8091},permissions=['geolocation','camera'])
    page=ctx.new_page(); errors=[]; page.on('pageerror',lambda e: errors.append(str(e))); page.goto(url)
    def button(name): return page.get_by_role('button',name=name,exact=True)
    def text(name): return page.get_by_text(name,exact=True).filter(visible=True).first
    def close(): button('Tutup').first.click()
    # Check real, freely playing pixels, not a manually advanced transform.
    wave=page.locator('img[src*="nubi-wave."][src$=".webp"]').first
    expect(wave).to_be_visible(timeout=10000)
    page.wait_for_function("[...document.images].some(i=>i.src.includes('nubi-wave.')&&i.complete&&i.naturalWidth>0)")
    box=wave.bounding_box(); frames=[]
    for _ in range(7):
        page.wait_for_timeout(155);frames.append(Image.open(io.BytesIO(page.screenshot(clip=box))).convert('RGB'))
    w,h=frames[0].size;hand=(int(w*.02),int(h*.31),int(w*.35),int(h*.78));face=(int(w*.53),int(h*.39),int(w*.77),int(h*.63))
    def delta(f,r): return sum(ImageStat.Stat(ImageChops.difference(frames[0].crop(r),f.crop(r))).mean)/3
    assert max(delta(f,hand) for f in frames)>7 and max(delta(f,face) for f in frames)<3, 'The paw must visibly wave while the face stays still.'
    expect(text('Halo, Arya!')).to_be_visible(timeout=20000)
    page.wait_for_timeout(400);page.screenshot(path='/tmp/nuvora-final-desktop.png')
    page.wait_for_function("[...document.images].some(i=>i.currentSrc.includes('1796319589415_n7gqeeqpb')&&i.naturalWidth>0)")
    button('Sapa Nubi, maskot Nuvora').click();expect(text('Semangat, Arya Pratama!')).to_be_visible()
    page.wait_for_function("[...document.images].some(i=>i.currentSrc.includes('1796319589580_rotyxkz1u')&&i.naturalWidth>0)")
    text('Absen masuk').click(); page.wait_for_function("document.querySelector('video')?.videoWidth > 0")
    expect(text('Lokasi terdeteksi')).to_be_visible(); expect(page.locator('input[type=file]')).to_have_count(0); button('Potret & absen masuk').click()
    expect(text('Kehadiran tercatat!')).to_be_visible();text('Lihat bukti kehadiran').click();expect(text('Detail kehadiran')).to_be_visible();close()
    button('Lihat semua absensi').click();expect(text('Riwayat absensi')).to_be_visible();box=page.get_by_placeholder('Cari tanggal atau hari…');box.fill('not-a-date-xyz');expect(text('Tidak ada catatan yang cocok')).to_be_visible();text('Reset filter').click();expect(text('8 hari')).to_be_visible();button('Halaman berikutnya').click();expect(text('5 hari')).to_be_visible();button('Halaman sebelumnya').click();expect(text('8 hari')).to_be_visible()
    button('Jadwal').click();expect(text('Kalender kerja')).to_be_visible();button('Minggu berikutnya').click();text('Kembali ke hari ini').click()
    button('Profil karyawan').click();page.get_by_label('Nama tampilan',exact=True).fill('Arin Wijaya');text('Simpan perubahan').click();button('Beranda').click();expect(text('Halo, Arin!')).to_be_visible()
    button('Notifikasi').click();text('Tandai sudah dibaca').click();expect(text('Semua dibaca')).to_be_visible();close()
    page.wait_for_function("navigator.serviceWorker.controller !== null");ctx.set_offline(True);expect(text('Offline')).to_be_visible();page.reload();expect(text('Halo, Arin!')).to_be_visible(timeout=22000);expect(text('Offline')).to_be_visible()
    text('Absen pulang').click();page.wait_for_function("document.querySelector('video')?.videoWidth > 0");expect(text('Lokasi terdeteksi')).to_be_visible();button('Potret & absen pulang').click();expect(text('Kehadiran tercatat!')).to_be_visible();close()
    expect(text('Lihat absensi hari ini')).to_be_visible();ctx.set_offline(False)
    # Inspect the actual database; time travel one image beyond its 90-day TTL.
    result=page.evaluate('''async()=>{const d=await new Promise(resolve=>{const r=indexedDB.open('nuvora-workspace');r.onsuccess=()=>resolve(r.result)});const read=r=>new Promise(ok=>r.onsuccess=()=>ok(r.result));const photos=await read(d.transaction('photos').objectStore('photos').getAll());const events=await read(d.transaction('events').objectStore('events').getAll());const t=d.transaction('photos','readwrite');t.objectStore('photos').put({...photos[0],expires:Date.now()-1});await new Promise(ok=>t.oncomplete=ok);d.close();return {count:photos.length,real:events.filter(e=>!e.sample).length,gps:events.find(e=>!e.sample&&e.kind==='in').point.latitude,bytes:photos.map(p=>p.uri.length),expiry:events.filter(e=>!e.sample).every(e=>e.expires-e.at===90*86400000)}}''');assert result['count']==2 and result['real']==2 and result['expiry'] and result['gps']==-6.2242, result
    page.reload();button('Lewati animasi pembuka').click();expect(text('Halo, Arin!')).to_be_visible();count=page.evaluate('''async()=>{const d=await new Promise(ok=>{const r=indexedDB.open('nuvora-workspace');r.onsuccess=()=>ok(r.result)});return await new Promise(ok=>{const r=d.transaction('photos').objectStore('photos').count();r.onsuccess=()=>ok(r.result)})}''');assert count==1
    for w in [320,390,768,1024]:
        page.set_viewport_size({'width':w,'height':844});page.wait_for_timeout(200);assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),f'Horizontal overflow at {w}'
    fresh=browser.new_context(viewport={'width':390,'height':844});mp=fresh.new_page();mp.on('pageerror',lambda e:errors.append(str(e)));mp.goto(url);expect(mp.get_by_text('Halo, Arya!',exact=True)).to_be_visible(timeout=22000);mp.screenshot(path='/tmp/nuvora-final-mobile.png');mp.emulate_media(color_scheme='dark');mp.wait_for_timeout(200);mp.screenshot(path='/tmp/nuvora-final-dark.png');assert not errors,errors
    print('PASS: automatic live camera and GPS, one-shot check-in/out, persistence, history filters, profile, navigation, notification, offline restart, expiry deletion, 4 viewport sizes.');print(json.dumps(result));browser.close()
finally:srv.shutdown()
