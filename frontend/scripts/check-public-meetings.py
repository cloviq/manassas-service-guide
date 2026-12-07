"""Smoke-test a built Guide on loopback using Chromium and Playwright.

Serve the frontend with npm run preview. The session responses are fixtures.
The archive stays readable independently of its public comment threads.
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

    topic = {
        "slug": "center-street",
        "title": "Center Street apartments and parking",
        "question": "What should neighbors know about the project?",
        "post_count": 0,
    }

    def handle_api(route):
        path = urlsplit(route.request.url).path
        api_calls.append(path)
        if path.endswith("/passages"):
            route.fulfill(json={"counts": {"general": 0, "agenda": 1, "recommendation": 2, "council": 0, "participation": 0}, "quotes": {"recommendation": ["advance notice to neighbors"]}})
        elif path == "/api/forum/topics":
            route.fulfill(json=[topic])
        elif path == "/api/forum/topics/center-street/posts":
            route.fulfill(json={"posts": [], "next_before": None})
        else:
            route.fulfill(status=401, content_type="application/json", body="{}")

    page.route("**/api/**", handle_api)
    page.goto(base)
    entry = page.locator('a[href="/meetings"]').first
    forum = page.get_by_role("link", name="Community forum", exact=True).first
    expect(forum).to_be_in_viewport()
    expect(forum).to_have_attribute("href", "/forum")
    expect(entry).to_be_visible()
    check_width(page)
    assert set(api_calls) <= {"/api/auth/me"}
    api_calls.clear()
    follow_with_keyboard(page, entry)
    expect(page).to_have_title("Public meetings · Manassas Service Guide")
    check_width(page)
    select = page.get_by_label("Public body")
    select.focus()
    select.press("p")
    expect(page.get_by_role("article")).to_have_count(1)
    assert not api_calls, api_calls
    follow_with_keyboard(page, page.get_by_role("link", name="Read meeting record: Center Street apartments and parking garage"))
    expect(page.get_by_role("link", name="Read the Commission minutes")).to_be_visible()
    check_width(page)
    follow_with_keyboard(page, page.get_by_role("button", name="Commission recommendation: 2 comments"))
    margin = page.get_by_role("complementary", name="Comments on Commission recommendation")
    expect(margin).to_be_focused()
    expect(margin).to_be_in_viewport()
    page.get_by_role("button", name="View passage").click()
    expect(page.locator("#recommendation")).to_be_focused()
    paragraph = page.locator('[data-passage="recommendation"]')
    stored = paragraph.locator("mark.cg-stored-quote", has_text="advance notice to neighbors")
    expect(stored).to_be_visible()
    stored.click()
    expect(margin.locator("blockquote.cg-current-quote")).to_have_text("advance notice to neighbors")
    page.get_by_role("button", name="All section comments").click()
    page.get_by_role("button", name="View passage").click()
    paragraph.evaluate("""el => {
        const range = document.createRange();
        const start = el.firstChild.textContent.indexOf('ten affordable units');
        range.setStart(el.firstChild, start);
        range.setEnd(el.firstChild, start + 'ten affordable units'.length);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
    }""")
    page.get_by_role("button", name="Comment on selected text").click()
    expect(paragraph.locator("mark").filter(has_text="ten affordable units")).to_have_text("ten affordable units")
    expect(margin).to_be_focused()
    check_width(page)
    page.goto(base + "/meetings#remote")
    target = page.get_by_role("heading", name="Attend or comment remotely")
    expect(target).to_be_in_viewport()
    expect(target).to_be_focused()
    page.keyboard.press("Tab")
    expect(page.get_by_role("link", name="Council meetings and agendas")).to_be_focused()
    page.goto(base + "/meetings/budget#participation")
    expect(page.get_by_role("heading", name="School budget goals for FY 2028")).to_be_visible()
    expect(page.get_by_role("complementary", name="Comments on Public participation")).to_be_visible()
    check_width(page)
    page.goto(base + "/meetings/eligibility")
    expect(page).to_have_url(base + "/forum")
    assert not errors, errors

    page.unroute("**/api/**", handle_api)
    page.route("**/api/auth/me", lambda route: route.fulfill(
        json={"id": "test", "username": "neighbor", "role": "user"}))
    page.goto(base)
    expect(page.get_by_role("heading", name="How can we help?")).to_be_visible()
    forum = page.get_by_role("link", name="Community forum", exact=True).first
    expect(forum).to_be_in_viewport()
    expect(forum).to_have_attribute("href", "/forum")
    check_width(page)
    context.close()
    print(f"PASS at {width}px: public and signed-in forum entry, filter, decision record, discussion link and keyboard navigation")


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
    expect(page.locator('a[href="/meetings"]').first).to_have_attribute("href", "/meetings")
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
