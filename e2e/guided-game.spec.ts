import { expect, type Locator, type Page, test } from "@playwright/test";

const PARODY_NOTICE =
  "RISKander on satiiriline väljamõeldud projekt ega ole Recander OÜ ametlik mäng ega veebileht.";
const OUTPUT_SCREENSHOT =
  "/Users/magnussirelmets/Documents/Codex/2026-08-29/s/outputs/riskander-mvp.png";

type BrowserProblems = {
  consoleErrors: string[];
  pageErrors: string[];
};

function collectBrowserProblems(page: Page): BrowserProblems {
  const problems: BrowserProblems = { consoleErrors: [], pageErrors: [] };
  page.on("console", (message) => {
    if (message.type() === "error") problems.consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => problems.pageErrors.push(error.message));
  return problems;
}

async function openCleanSetup(page: Page) {
  await page.goto("/");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await expect(page.getByRole("heading", { name: "Mängu seadistamine" })).toBeVisible();
}

async function tabTo(page: Page, target: Locator, maximumTabs = 20) {
  for (let index = 0; index < maximumTabs; index += 1) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((element) => element === document.activeElement)) return;
  }
  throw new Error(`Keyboard focus did not reach ${await target.getAttribute("aria-label") ?? await target.textContent() ?? "target"}.`);
}

async function expectVisibleFocus(target: Locator) {
  await expect(target).toBeFocused();
  const focusStyle = await target.evaluate((element) => {
    const style = getComputedStyle(element);
    return { outlineStyle: style.outlineStyle, outlineWidth: Number.parseFloat(style.outlineWidth) };
  });
  expect(focusStyle.outlineStyle).not.toBe("none");
  expect(focusStyle.outlineWidth).toBeGreaterThanOrEqual(3);
}

async function startTwoPlayerGame(page: Page) {
  await page.getByRole("button", { name: "2 mängijat" }).click();
  await page.getByLabel("Mängija 1 nimi").fill("Marta");
  await page.getByLabel("Mängija 2 nimi").fill("Joonas");
  await page.getByRole("button", { name: "Alusta mängu" }).click();
  await expect(page.getByRole("heading", { name: "Mäng on pooleli" })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("two players reach the first payment decision and resume it locally", async ({ page }, testInfo) => {
  const problems = collectBrowserProblems(page);
  await openCleanSetup(page);
  await startTwoPlayerGame(page);

  await expect(page.getByText("1. voor")).toBeVisible();
  await expect(page.getByText("Marta kord")).toBeVisible();
  await expect(page.getByText("Anna projektijuhi telefonimärk aktiivsele mängijale.")).toBeVisible();
  await expect(page.getByText(PARODY_NOTICE, { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Alusta käiku" }).click();
  await expect(page.getByText("Veereta liikumistäringut ja liiguta oma nuppu sama arv ruute.")).toBeVisible();
  await page.getByLabel("Liikumise tulemus").selectOption("1");
  await page.getByRole("button", { name: "Kinnita liikumine" }).click();

  await page.getByRole("button", { name: "Ava objekt Klaasmaja" }).click();
  await expect(page.getByRole("heading", { name: "Tõesta makse kriitilisus" })).toBeVisible();
  await expect(page.getByText("Võta projektijuhi telefonimärk.")).toBeVisible();

  const physicalDiceMode = page.getByRole("radio", { name: "Sisesta füüsiline tulemus" });
  await physicalDiceMode.check();
  await page.getByLabel("Sinine täring").selectOption("6");
  await page.getByLabel("Punane täring").selectOption("1");
  await page.getByRole("button", { name: "Kinnita veeretus" }).click();

  await expect(page.getByRole("heading", { name: "Suuna üks makse" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Suuna makse: Marta" })).toBeEnabled();

  if (testInfo.project.name === "desktop-1440") {
    await page.screenshot({ path: OUTPUT_SCREENSHOT, fullPage: true });
  }

  await page.getByRole("button", { name: "Suuna makse: Marta" }).click();
  await expect(page.getByRole("heading", { name: "Sulge käik" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Lõpeta käik" })).toBeEnabled();

  await page.reload();
  await expect(page.getByRole("heading", { name: "Sulge käik" })).toBeVisible();
  await expect(page.getByText("Marta kord")).toBeVisible();
  await expect(page.getByRole("button", { name: "Lõpeta käik" })).toBeEnabled();

  expect(problems.pageErrors).toEqual([]);
  expect(problems.consoleErrors).toEqual([]);
});

test("keyboard focus and responsive controls remain usable", async ({ page }, testInfo) => {
  const problems = collectBrowserProblems(page);
  await openCleanSetup(page);

  const twoPlayers = page.getByRole("button", { name: "2 mängijat" });
  await tabTo(page, twoPlayers);
  await expectVisibleFocus(twoPlayers);
  await page.keyboard.press("Enter");

  const firstName = page.getByLabel("Mängija 1 nimi");
  await tabTo(page, firstName);
  await expectVisibleFocus(firstName);
  await firstName.fill("Marta");

  const firstRole = page.getByLabel("Mängija 1 roll");
  await tabTo(page, firstRole);
  await expectVisibleFocus(firstRole);

  await page.getByLabel("Mängija 2 nimi").fill("Joonas");
  const secondRole = page.getByLabel("Mängija 2 roll");
  await secondRole.focus();
  await expectVisibleFocus(secondRole);

  const start = page.getByRole("button", { name: "Alusta mängu" });
  await tabTo(page, start);
  await expectVisibleFocus(start);
  await page.keyboard.press("Enter");

  await page.getByRole("button", { name: "Alusta käiku" }).click();
  await page.getByRole("button", { name: "Kinnita liikumine" }).click();
  await page.getByRole("button", { name: "Ava objekt Klaasmaja" }).click();

  const digitalDiceMode = page.getByRole("radio", { name: "Veereta rakenduses" });
  await tabTo(page, digitalDiceMode);
  await expectVisibleFocus(digitalDiceMode);
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Sisesta füüsiline tulemus" })).toBeChecked();

  if (testInfo.project.name === "mobile-360") {
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.innerWidth);

    const controls = page.locator("button:visible, select:visible, input:not([type='radio']):visible");
    for (const control of await controls.all()) {
      expect(await control.evaluate((element) => element.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    }
  } else {
    const actionHeading = page.getByRole("heading", { name: "Tõesta makse kriitilisus" });
    expect(await actionHeading.evaluate((element) => element.getBoundingClientRect().bottom)).toBeLessThanOrEqual(900);
  }

  expect(problems.pageErrors).toEqual([]);
  expect(problems.consoleErrors).toEqual([]);
});
