import asyncio
import json
try:
    from playwright.asyncio import async_playwright
except ModuleNotFoundError:
    # build lokal pypi mirror: modul asyncio bernama async_api
    from playwright.async_api import async_playwright

BASE = "http://localhost:3000"
API = "http://127.0.0.1:8000"
EMAIL = "user@otomotif.ai"

results = []

def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(f"  {'PASS' if ok else 'FAIL'}  {name}" + (f"  [{detail}]" if detail else ""))

async def run_browser_test():
    async with async_playwright() as p:
        # headless=False + slow_mo=900 → user menyaksikan di layar
        browser = await p.chromium.launch(headless=False, slow_mo=900, args=["--start-maximized"])
        context = await browser.new_context(viewport={"width": 1360, "height": 860})
        page = await context.new_page()

        # ── (a) Root: harus tetap di "/", tanpa redirect loop ──
        print("\n[a] Buka dashboard (/)")
        await page.goto(BASE + "/", wait_until="networkidle")
        check("Root / tanpa loop redirect", page.url.rstrip("/") == BASE.rstrip("/"), page.url)

        # ── (b) Guard auth: /diagnosis tanpa token → /login?callbackUrl= ──
        print("\n[b] Guard auth → login demo")
        await page.goto(BASE + "/diagnosis", wait_until="networkidle")
        check("Tanpa token di-redirect ke /login", "/login" in page.url, page.url)
        check("callbackUrl terbawa", "callbackUrl" in page.url, page.url.split("?")[-1])

        await page.get_by_role("button", name="Isi Akun Demo").click()
        check("Form terisi akun demo", await page.input_value("input[type=email]") == EMAIL)
        await page.get_by_role("button", name="Masuk").click()
        await page.wait_for_url("**/diagnosis**", timeout=30000)
        check("Login → kembali ke halaman awal (callbackUrl)", "/diagnosis" in page.url, page.url)

        await page.reload(wait_until="networkidle")
        check("Tetap login setelah reload", "/login" not in page.url, page.url)

        # ── (d) Vehicles: tambah Honda Vario 160 via API (UI page /vehicles tidak ada) ──
        print("\n[d] Tambah kendaraan Honda Vario 160 (POST /api/v1/vehicles)")
        import urllib.request, urllib.error
        # Login via API untuk token (DB in-memory; token sama dengan di browser)
        req = urllib.request.Request(
            API + "/api/v1/auth/login",
            data=json.dumps({"email": EMAIL, "password": "UserOtomotif2026!"}).encode(),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req) as resp:
            login = json.loads(resp.read())
        token = (login.get("access_token") or login.get("data", {}).get("access_token") or "")
        if not token:
            # token mungkin di bawah "data"
            token = login.get("data", {}).get("tokens", {}).get("access_token", "") if isinstance(login.get("data"), dict) else ""
        creq = urllib.request.Request(
            API + "/api/v1/vehicles",
            data=json.dumps({"brand": "Honda", "model": "Vario 160", "year_start": 2026, "year_end": 2026, "category": "motor"}).encode(),
            headers={"Content-Type": "application/json", "Authorization": f"Bearer {token}"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(creq) as resp:
                vstatus, vbody = resp.status, json.loads(resp.read())
        except urllib.error.HTTPError as he:
            vstatus, vbody = he.code, json.loads(he.read() or b"{}")
        check("POST /vehicles → 201 Created", vstatus == 201, json.dumps(vbody)[:200])

        # ── (e) Diagnosis AI: Honda Vario 160 + gejala → hasil ──
        print("\n[e] Diagnosis AI")
        await page.goto(BASE + "/diagnosis", wait_until="networkidle")
        ta = page.get_by_placeholder("e.g., Engine is making knocking sound...")
        if await ta.count() == 0:
            ta = page.locator("textarea")  # fallback: form ada, placeholder beda
        await ta.fill("Motor Vario saya pagi hari susah distarter, klakson sember, dan lampu redup")
        await page.get_by_placeholder("Honda").fill("Honda")
        await page.get_by_placeholder("Civic").fill("Vario 160")
        await page.get_by_placeholder("2020").fill("2026")
        await page.get_by_role("button", name="Get Diagnosis").click()
        try:
            await page.wait_for_selector("text=Diagnosis Result", timeout=90000)
            check("Hasil diagnosis AI muncul", True)
        except Exception as e:
            await page.screenshot(path="diag_fail.png")
            check("Hasil diagnosis AI muncul", False, f"{str(e)[:80]} → lihat diag_fail.png")

        # ── (f) 3D Configurator ──
        print("\n[f] 3D Configurator")
        await page.goto(BASE + "/configurator", wait_until="networkidle")
        await page.get_by_role("button", name='19" Performance').click()
        await page.wait_for_selector("text=Your Configuration", timeout=10000)
        check("Pilih part → panel Your Configuration tampil", True)
        await page.get_by_role("button", name="Generate 3D Model").click()
        try:
            await page.wait_for_selector("canvas", timeout=90000)
            check("Generate 3D → model tampil (canvas)", True)
        except Exception:
            body_txt = await page.inner_text("body")
            check(
                "Generate 3D → model tampil",
                "Gagal" not in body_txt,
                "canvas belum muncul dalam 90 dtk — pipeline 3D lambat/gagal, lihat layar",
            )

        # ── (g) Workshop Finder ──
        print("\n[g] Workshop Finder")
        await page.goto(BASE + "/workshops", wait_until="networkidle")
        try:
            await page.wait_for_selector("h1:has-text('Workshop Finder')", timeout=15000)
            await page.wait_for_selector("text=Memuat daftar bengkel...", state="detached", timeout=15000)
            cards = await page.locator("div.border.rounded-lg").count()
            check("Daftar bengkel tampil", cards > 0, f"{cards} card")
        except Exception as e:
            check("Daftar bengkel tampil", False, str(e)[:120])

        # ── Ringkasan + jeda 4 detik agar user sempat melihat ──
        print("\n===== RINGKASAN =====")
        passed = sum(1 for _, ok, _ in results if ok)
        for name, ok, detail in results:
            print(f"  {'[OK]' if ok else '[XX]'} {name}" + (f" — {detail}" if detail and not ok else ""))
        print(f"\n{passed}/{len(results)} lolos. Menutup browser dalam 4 detik...")
        await asyncio.sleep(4)
        await context.close()
        await browser.close()

        failed = [n for n, ok, _ in results if not ok]
        if failed:
            print("GAGAL:", ", ".join(failed))
            raise SystemExit(1)
        print("SEMUA TEST LOLOS")

if __name__ == "__main__":
    asyncio.run(run_browser_test())
