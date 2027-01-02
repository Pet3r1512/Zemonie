import { expect, test } from "@playwright/test";

for (const hasTouch of [true, false]) {
  test.describe(`Review feedback with a ${hasTouch ? "touch" : "fine"} pointer`, () => {
    test.use({ hasTouch, viewport: { width: 844, height: 390 } });

    test("keeps the correct font size on focus across the md breakpoint", async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem("zemonie-lang", "en");
      });
      await page.goto("/e2e/fixtures/review-fields.html");
      const feedback = page.getByRole("textbox", { name: "Feedback (optional)" });

      for (const width of [844, 768, 767]) {
        await page.setViewportSize({ width, height: 390 });
        const expected = hasTouch || width < 768 ? "16px" : "14px";
        await expect(feedback).toHaveCSS("font-size", expected);
        await feedback.focus();
        await expect(feedback).toBeFocused();
        await expect(feedback).toHaveCSS("font-size", expected);
        await feedback.blur();
      }
    });
  });
}
