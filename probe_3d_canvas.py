"""Probe: apakah canvas 3D benar-benar render setelah Generate? (throwaway, tidak masuk commit)"""
import asyncio, sys
try:
    from playwright.asyncio import async_playwright
except ModuleNotFoundError:
    from playwright.async_api import async_playwright

BASE = "http://localhost:3000"
API = "http://localhost:8000"

async def main():
    errors = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page()
        page.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))
        page.on("console", lambda m: errors.append(f"CONSOLE[{m.type}]: {m.text}") if m.type in ("error",) else None)
        page.on("requestfailed", lambda r: errors.append(f"REQFAIL: {r.url} {r.failure}"))

        # login via demo (alur test_browser.py: /diagnosis → redirect /login?callbackUrl)
        await page.goto(f"{BASE}/diagnosis", wait_until="networkidle")
        assert "/login" in page.url, f"harusnya redirect ke login, dapat {page.url}"
        await page.get_by_role("button", name="Isi Akun Demo").click()
        await page.get_by_role("button", name="Masuk").click()
        await page.wait_for_url("**/diagnosis**", timeout=30000)
        print("login ok →", page.url)

        # configurator
        await page.goto(f"{BASE}/configurator", wait_until="networkidle")
        await page.get_by_role("button", name='19" Performance').click()
        await page.wait_for_selector("text=Your Configuration", timeout=10000)
        await page.get_by_role("button", name="Generate 3D Model").click()
        print("generate diklik")

        canvas_ok = False
        for i in range(40):  # max 120 dtk
            if await page.locator("canvas").count() > 0:
                canvas_ok = True
                print(f"CANVAS MUNCUL setelah ~(i+1)*3 dtk")
                break
            await page.wait_for_timeout(3000)

        body = (await page.inner_text("body"))[:300].replace("\n", " | ")
        await page.screenshot(path="probe_3d_canvas.png", full_page=False)
        await browser.close()

    print(f"\nCANVAS: {'OK' if canvas_ok else 'TIDAK MUNCUL'}")
    print(f"BODY: {body}")
    print(f"--- errors ({len(errors)}) ---")
    for e in errors[:25]:
        print(e)
    sys.exit(0 if canvas_ok else 1)

asyncio.run(main())
