import { chromium, expect, test, type Page } from "@playwright/test";
import { localSupabase } from "../support/local-supabase";

const { MAILPIT_URL } = localSupabase();

async function signIn(page: Page, email: string) {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("E-posta adresin").fill(email);
  await page.getByRole("button", { name: "Giriş bağlantısı gönder" }).click();
  await expect(page.getByText("E-postanı kontrol et")).toBeVisible();

  let link = "";
  await expect(async () => {
    const search = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
    const { messages } = await search.json();
    const message = await (await fetch(`${MAILPIT_URL}/api/v1/message/${messages[0].ID}`)).json();
    link = message.HTML.match(/href="([^"]+)"/)[1].replaceAll("&amp;", "&");
  }).toPass();
  await page.goto(link);
}

/** A fictional CV printed to a real PDF, so the actual reader is exercised. */
async function cvPdf(phone: string) {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(`<h1>Deniz Örnek</h1><p>deniz@example.com</p><p>${phone}</p>
    <h2>Deneyim</h2><p>Acme Yazılım, Backend Developer, Ocak 2022 ile Aralık 2023 arasında ödeme servisleri yazdı.</p>`);
  const buffer = await page.pdf();
  await browser.close();
  return { name: `cv-${phone.slice(-2)}.pdf`, mimeType: "application/pdf", buffer };
}

test("a new user sets up, edits and deletes their profile", async ({ page }) => {
  await signIn(page, `${crypto.randomUUID()}@example.com`);
  const next = page.getByRole("button", { name: "Kaydet ve devam et" });

  await test.step("CVs are read and a bad file is explained", async () => {
    await expect(page).toHaveURL(/onboarding\/cv$/);
    const input = page.getByLabel("CV dosyası", { exact: true });
    await input.setInputFiles({ name: "notes.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") });
    await expect(page.getByText("Yalnızca PDF veya Word")).toBeVisible();
    await input.setInputFiles([await cvPdf("+90 555 000 00 01"), await cvPdf("+90 555 000 00 02")]);
    await expect(page.getByText("Yalnızca iletişim bilgilerin okundu")).toHaveCount(2);
    await next.click();
  });

  await test.step("links are checked", async () => {
    await page.getByLabel("LinkedIn").fill("example.com/deniz");
    await next.click();
    await expect(page.getByText("linkedin.com/in/kullanici-adi biçiminde")).toBeVisible();
    await page.getByLabel("LinkedIn").fill("linkedin.com/in/deniz-ornek");
    await next.click();
  });

  await test.step("a contradiction has to be settled", async () => {
    await expect(page).toHaveURL(/review$/);
    await expect(page.getByText("Kaynaklar farklı, hangisi doğru?")).toBeVisible();
    await next.click();
    await expect(page.getByText("1 bilgide kaynaklar çelişiyor")).toBeVisible();
    await page.getByRole("radio", { name: /555 000 00 02/ }).check();

    await page.getByRole("button", { name: "İş deneyimi ekle" }).click();
    await page.getByLabel("Unvan").fill("Backend Developer");
    await page.getByLabel("Şirket").fill("Acme Yazılım");
    await page.getByLabel("Başlangıç").fill("Ocak 2022");
    await page.getByRole("button", { name: "Kaydet", exact: true }).click();
    await expect(page.getByText("Tarihi 2024 veya 2024-09 biçiminde yaz.")).toBeVisible();
    await page.getByLabel("Başlangıç").fill("2022-01");
    await page.getByLabel("Bitiş").fill("2023-12");
    await page.getByRole("button", { name: "Kaydet", exact: true }).click();
    await expect(page.getByText("Backend Developer, Acme Yazılım")).toBeVisible();
    await next.click();
  });

  await test.step("preferences use what is known and survive an error", async () => {
    await expect(page).toHaveURL(/preferences$/);
    await expect(page.getByLabel("Orta seviye")).toBeChecked();
    await page.getByRole("button", { name: "+ Backend Developer" }).click();
    await page.getByLabel("Uzaktan").check();
    await next.click();
    await expect(page.getByText("En az bir ülke seç.")).toBeVisible();
    await expect(page.getByLabel("Uzaktan")).toBeChecked();
    await page.getByLabel("Nerede çalışmak istiyorsun?").selectOption({ label: "Türkiye" });
    await page.getByLabel("Nerede çalışmak istiyorsun?").selectOption({ label: "Almanya" });
    await next.click();
  });

  await test.step("only Türkiye asks about military service", async () => {
    await expect(page).toHaveURL(/countries$/);
    await expect(page.getByLabel("Askerlik durumun")).toHaveCount(1);
    await next.click();
    await expect(page.getByText("Çalışma izni durumunu seç.")).toHaveCount(2);
    await page.getByLabel("Vatandaşıyım").first().check();
    await page.getByLabel("Vize desteği gerekiyor").last().check();
    await page.getByLabel("Tutar").first().fill("100000");
    await next.click();
  });

  await test.step("setup can be left and continued", async () => {
    await expect(page).toHaveURL(/summary$/);
    await page.goto("/");
    await expect(page).toHaveURL(/summary$/);
    await expect(page.getByText("En az 100.000 TRY, aylık net")).toBeVisible();
    await expect(page.getByLabel("Toplu onayımla gönder")).toBeChecked();
    await page.getByRole("button", { name: "Profilimi onayla" }).click();
    await expect(page).toHaveURL(/profile$/);
  });

  await test.step("the submission mode is saved", async () => {
    await page.getByLabel("Otomatik gönder").check();
    await expect(page.getByText("Kaydedildi")).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Otomatik gönder")).toBeChecked();
  });

  await test.step("nothing is wider than a phone", async () => {
    for (const path of ["/profile", "/onboarding/review", "/onboarding/preferences", "/onboarding/countries"]) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });

  await test.step("the account can be deleted", async () => {
    await page.goto("/profile");
    await page.getByRole("button", { name: "Hesabımı sil" }).click();
    await page.getByRole("button", { name: "Evet, kalıcı olarak sil" }).click();
    await expect(page).toHaveURL(/login$/);
    await page.goto("/profile");
    await expect(page).toHaveURL(/login$/);
  });
});

test("a used or foreign sign-in link explains itself", async ({ page }) => {
  await page.goto("/auth/callback?code=unknown");
  await expect(page.getByText("Bağlantı açılamadı.")).toBeVisible();
});
