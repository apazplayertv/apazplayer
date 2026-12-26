import test from "node:test";
import assert from "node:assert/strict";
import { detectTextLang, resolveConversationLang } from "../support-ai-lang.ts";

test("detectTextLang correctly identifies French phrases with shared Spanish stopwords", () => {
  assert.equal(detectTextLang("Que proposez vous en série ?"), "fr");
  assert.equal(detectTextLang("Que avez vous en film ?"), "fr");
  assert.equal(detectTextLang("La liste de chaînes"), "fr");
  assert.equal(detectTextLang("C'est un film en HD"), "fr");
  assert.equal(detectTextLang("Un problème de son"), "fr");
  assert.equal(detectTextLang("Que contient le pack en France ?"), "fr");
});

test("detectTextLang still identifies other supported languages accurately", () => {
  assert.equal(detectTextLang("Hola, quiero probar gratis un mes"), "es");
  assert.equal(detectTextLang("¿Qué series tenéis en el catálogo?"), "es");
  assert.equal(detectTextLang("Can you help me watch movies?"), "en");
  assert.equal(detectTextLang("Olá, quero testar os canais"), "pt");
  assert.equal(detectTextLang("Hallo, ich habe ein Problem"), "de");
  assert.equal(detectTextLang("Ciao, non funziona sulla TV"), "it");
  assert.equal(detectTextLang("Hoi, de playlist werkt niet"), "nl");
  assert.equal(detectTextLang("مرحبا، أحتاج مساعدة"), "ar");
  assert.equal(detectTextLang("Привет, нужна помощь"), "ru");
  assert.equal(detectTextLang("こんにちは、助けてください"), "ja");
  assert.equal(detectTextLang("你好，我需要帮助"), "zh");
});

test("resolveConversationLang preserves French in the exact screenshot scenario", () => {
  const lang = resolveConversationLang({
    message: "Que proposez vous en série ?",
    history: [
      {
        role: "assistant",
        content:
          'Vous pouvez les trouver dans la section "Pass VIP" de votre espace membre. Avez-vous une préférence pour une durée spécifique ?',
      },
    ],
    fallbackLang: "fr",
  });
  assert.equal(lang, "fr");
});

test("resolveConversationLang keeps established language on short ambiguous replies", () => {
  assert.equal(
    resolveConversationLang({
      message: "ok",
      history: [{ role: "assistant", content: "Hey! How can I help you get started?" }],
      fallbackLang: "fr",
    }),
    "en"
  );
  assert.equal(
    resolveConversationLang({
      message: "USA",
      history: [{ role: "user", content: "I am looking for a playlist for movies" }],
      fallbackLang: "fr",
    }),
    "en"
  );
});

test("resolveConversationLang switches when user clearly writes in another language", () => {
  assert.equal(
    resolveConversationLang({
      message: "Hola, quiero probar los canales de España",
      history: [
        {
          role: "assistant",
          content: "Bonjour ! Comment puis-je vous aider ?",
        },
      ],
      fallbackLang: "fr",
    }),
    "es"
  );
});
