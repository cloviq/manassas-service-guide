"""Smoke-test a built Guide on loopback using Chromium and Playwright.

Serve the frontend with npm run preview. The session responses are fixtures.
The meeting pages must work with every API request blocked.
"""
import os
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


def check_width(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), page.url


def follow_with_keyboard(page, link):
    for _ in range(40):
        page.keyboard.press("Tab")
        if link.evaluate("el => el === document.activeElement"):
            page.keyboard.press("Enter")
            return
    raise AssertionError(f"Could not reach {link.inner_text()} by Tab")


def check(browser, base, width):
    context = browser.new_context(viewport={"width": width, "height": 844})
    page = context.new_page()
    errors = []
    api_calls = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def handle_api(route):
        api_calls.append(urlsplit(route.request.url).path)
        route.fulfill(status=401, content_type="application/json", body="{}")

    page.route("**/api/**", handle_api)
    page.goto(base)
    entry = page.get_by_role("link", name="Browse public meetings")
    expect(entry).to_be_visible()
    check_width(page)
    assert api_calls == ["/api/auth/me"]
    api_calls.clear()
    follow_with_keyboard(page, entry)
    expect(page).to_have_title("Public meetings · Manassas Service Guide")
    check_width(page)
    select = page.get_by_label("Public body")
    select.focus()
    select.press("p")
    expect(page.get_by_role("article")).to_have_count(1)
    follow_with_keyboard(page, page.get_by_role("link", name="Explore the archived decision"))
    expect(page.get_by_text("This hearing is closed.", exact=False)).to_be_visible()
    check_width(page)
    reply = page.get_by_text("Example of an opt-in official reply")
    follow_with_keyboard(page, reply)
    expect(page.get_by_text("Alex Reed · fictional council member")).to_be_visible()
    follow_with_keyboard(page, page.get_by_role("link", name="Try the fictional residency cases"))
    expect(page.get_by_role("heading", name="Who could post?")).to_be_visible()
    check_width(page)
    follow_with_keyboard(page, page.get_by_text("A renter inside City limits", exact=True))
    follow_with_keyboard(page, page.get_by_role("button", name="Preview a question as Maple"))
    expect(page.get_by_role("status")).to_contain_text("Only you see this preview")
    for title in ["A Manassas mailing address outside the City",
                  "A household member without bills in their name",
                  "An incorrect boundary or residency decision"]:
        follow_with_keyboard(page, page.get_by_text(title, exact=True))
    check_width(page)
    page.reload()
    expect(page.get_by_role("status")).to_have_count(0)
    page.goto(base + "/meetings#remote")
    target = page.get_by_role("heading", name="Attend or comment remotely")
    expect(target).to_be_in_viewport()
    expect(target).to_be_focused()
    page.keyboard.press("Tab")
    expect(page.get_by_role("link", name="Council meetings and agendas")).to_be_focused()
    assert not api_calls, api_calls
    assert not errors, errors
    context.close()
    print(f"PASS at {width}px: signed-out entry, filter, replay, official links, residency, keyboard and refresh")


def check_failed_guide_download(browser, base):
    context = browser.new_context()
    page = context.new_page()
    blocked = []
    page.route("**/api/auth/me", lambda route: route.fulfill(
        json={"id": "test", "username": "fixture", "role": "user"}))

    def reject_script(route):
        blocked.append(route.request.url)
        route.abort()

    chunk = "**/assets/App-*.js"
    page.route(chunk, reject_script)
    page.goto(base)
    expect(page.get_by_role("heading", name="The service guide could not load")).to_be_visible()
    assert blocked, "Expected the built Guide chunk to be requested and blocked"
    expect(page.get_by_role("link", name="Browse public meetings")).to_have_attribute("href", "/meetings")
    page.unroute(chunk, reject_script)
    page.get_by_role("button", name="Reload the guide").click()
    expect(page.get_by_role("heading", name="How can we help?")).to_be_visible()
    context.close()
    print("PASS: blocked authenticated Guide chunk shows recovery and reload restores the signed-in view")


if __name__ == "__main__":
    base = os.environ.get("FRONTEND_URL", "http://127.0.0.1:4173").rstrip("/")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
        for viewport_width in [320, 390, 1280]:
            check(browser, base, viewport_width)
        check_failed_guide_download(browser, base)
        browser.close()
