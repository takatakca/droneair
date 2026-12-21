import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const routes = [
  "/",
  "/solutions",
  "/contact",
  "/en",
  "/en/solutions",
  "/en/contact",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
];

for (const route of routes) {
  test(`axe + no horizontal overflow: ${route}`, async ({ page }) => {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toContainText("DRONE AIR");
    // The error boundary also says "DRONE AIR / ERROR": fail the gate instead of auditing it.
    await expect(page.locator("body")).not.toContainText("temporairement indisponible");
    await expect(page.locator("body")).not.toContainText("temporarily unavailable");
    // Audit the stable state rather than sampling reveal/fade opacity mid-transition.
    await page.waitForTimeout(900);

    const violations = (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze()
    ).violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");

    expect(
      violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        targets: violation.nodes.map((node) => node.target),
      })),
    ).toEqual([]);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test("keyboard skip-link reaches main content", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Aller au contenu principal" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
});

test("mobile navigation traps focus, closes with Escape and releases on desktop resize", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1440) >= 768, "mobile-only keyboard behavior");
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const trigger = page.getByRole("button", { name: "Ouvrir la navigation" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Navigation principale" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("link").first()).toBeFocused();

  await page.keyboard.press("Shift+Tab");
  await expect(dialog.getByRole("button", { name: /English/ })).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(dialog).toBeHidden();
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe("");
});

test("mission validation exposes required state and focuses the error summary", async ({ page }) => {
  await page.goto("/contact", { waitUntil: "domcontentloaded" });
  await expect(page.locator('input[name="name"]')).toHaveAttribute("required", "");
  await expect(page.locator('input[name="email"]')).toHaveAttribute("required", "");
  await expect(page.locator('input[name="consent"]')).toHaveAttribute("required", "");

  await page.getByRole("button", { name: "Envoyer la demande" }).click();
  const summary = page.getByRole("alert").filter({ hasText: "Corrigez les champs suivants" });
  await expect(summary).toBeVisible();
  await expect(summary).toBeFocused();
});

test("forgot-password does not claim success when the transport fails", async ({ page }) => {
  await page.route("**/auth/v1/recover**", (route) => route.abort("failed"));
  await page.goto("/forgot-password", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Courriel").fill("audit@example.test");
  await page.getByRole("button", { name: "Envoyer le lien" }).click();
  await expect(page.getByRole("alert")).toContainText("temporairement indisponible");
  await expect(page.getByText("Si un compte existe", { exact: false })).toHaveCount(0);
});
