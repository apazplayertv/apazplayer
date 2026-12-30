import test from "node:test";
import assert from "node:assert/strict";
import {
  formatAiMessageBody,
  formatEscalatedNoteBody,
  hasPendingAiEscalation,
  isAutoTrialThread,
  isThreadAiActive,
  isThreadHandedToHuman,
  stripAiMarkers,
} from "../vip-thread-ai.ts";

test("isAutoTrialThread detects localized +7d activation subjects", () => {
  const subjects = [
    "[Membre APZ-123456] +7 jours offerts activés (Android TV)",
    "[Membre APZ-123456] +7 free days activated (PS5)",
    "[Membre APZ-123456] +7 días gratis activados (Smart TV)",
    "[Membre APZ-123456] +7 dias grátis ativados (Windows)",
    "[Membre APZ-123456] تم تفعيل +7 أيام مجانية (Android)",
    "[Membre APZ-123456] +7日間無料トライアル有効化完了 (PS5)",
    "[Membre APZ-123456] +7 天免费试用已激活 (PS5)",
    "[Membre APZ-123456] +7 бесплатных дней активированы (PS5)",
    "[Membre APZ-123456] +7 Gratis-Tage aktiviert (Smart TV)",
    "[Membre APZ-123456] +7 giorni gratis attivati (LG webOS)",
    "[Membre APZ-123456] +7 gratis dagen geactiveerd (Windows)",
  ];
  for (const s of subjects) {
    assert.equal(isAutoTrialThread(s), true, `should match: ${s}`);
  }
  assert.equal(isAutoTrialThread("[Membre APZ-123456] Problème de lecture"), false);
});

test("isAutoTrialThread detects localized +1 free month activation subjects and Arabic body", () => {
  const subjects = [
    "[Membre APZ-123456] +1 mois offert activé (PS5)",
    "[Membre APZ-123456] +1 free month activated (PS5)",
    "[Membre APZ-123456] +1 mes gratis activado (PS5)",
    "[Membre APZ-123456] +1 mês grátis ativado (PS5)",
    "[Membre APZ-JFG89B] تم تفعيل شهر مجاني إضافي (PS5)",
    "[Membre APZ-123456] +1ヶ月無料トライアル有効化完了 (PS5)",
    "[Membre APZ-123456] +1 个月免费试用已激活 (PS5)",
    "[Membre APZ-123456] +1 бесплатный месяц активирован (PS5)",
    "[Membre APZ-123456] +1 Gratis-Monat aktiviert (PS5)",
    "[Membre APZ-123456] +1 mese gratis attivato (PS5)",
    "[Membre APZ-123456] +1 gratis maand geactiveerd (PS5)",
    "[Membre APZ-123456] +30 jours d'essai lecteur activés (PS5)",
    "[Membre APZ-123456] +30-day player trial activated (Android TV)",
    "[Membre APZ-123456] +30 días de prueba del reproductor activados (Windows)",
    "[Membre APZ-123456] +30 dias de teste do leitor ativados (PS5)",
    "[Membre APZ-123456] تم تفعيل تجربة المشغل +30 يوماً (PS5)",
    "[Membre APZ-123456] +30日間プレーヤー体験有効化完了 (PS5)",
    "[Membre APZ-123456] +30 天播放器试用已激活 (PS5)",
    "[Membre APZ-123456] +30 дней пробы плеера активированы (PS5)",
    "[Membre APZ-123456] +30 Tage Player-Test aktiviert (PS5)",
    "[Membre APZ-123456] +30 giorni di prova player attivati (PS5)",
    "[Membre APZ-123456] +30 dagen speler-proef geactiveerd (PS5)",
    "[Membre APZ-123456] +30 dni testu odtwarzacza aktywowane (PS5)",
    "[Membre APZ-123456] +30 gün oynatıcı denemesi etkinleştirildi (PS5)",
    "[Membre APZ-123456] +14 jours d'essai lecteur activés (PS5)",
    "[Membre APZ-123456] +14-day player trial activated (Android TV)",
    "[Membre APZ-123456] +14 días de prueba del reproductor activados (Windows)",
    "[Membre APZ-123456] +14 dias de teste do leitor ativados (PS5)",
    "[Membre APZ-123456] تم تفعيل تجربة المشغل +14 يوماً (PS5)",
    "[Membre APZ-123456] +14日間プレーヤー体験有効化完了 (PS5)",
    "[Membre APZ-123456] +14 天播放器试用已激活 (PS5)",
    "[Membre APZ-123456] +14 дней пробы плеера активированы (PS5)",
    "[Membre APZ-123456] +14 Tage Player-Test aktiviert (PS5)",
    "[Membre APZ-123456] +14 giorni di prova player attivati (PS5)",
    "[Membre APZ-123456] +14 dagen speler-proef geactiveerd (PS5)",
    "[Membre APZ-123456] +14 dni testu odtwarzacza aktywowane (PS5)",
    "[Membre APZ-123456] +14 gün oynatıcı denemesi etkinleştirildi (PS5)",
  ];
  for (const s of subjects) {
    assert.equal(isAutoTrialThread(s), true, `should match: ${s}`);
  }
  assert.equal(
    isAutoTrialThread("[Membre APZ-JFG89B] Suivi", [
      {
        sender: "admin",
        body: "مرحباً 👋\n\nتم تفعيل الشهر المجاني على PS5 (APZ-JFG89B) حتى 29 يناير 2027 ✅",
      },
    ]),
    true
  );
});

test("stripAiMarkers extracts flags and strips markers cleanly", () => {
  const aiMsg = formatAiMessageBody("Voici comment ajouter votre playlist.", false);
  assert.deepEqual(stripAiMarkers(aiMsg), {
    text: "Voici comment ajouter votre playlist.",
    isAi: true,
    suggestEscalate: false,
    isEscalatedNote: false,
  });

  const aiEsc = formatAiMessageBody("Je transfère votre demande.", true);
  assert.deepEqual(stripAiMarkers(aiEsc), {
    text: "Je transfère votre demande.",
    isAi: true,
    suggestEscalate: true,
    isEscalatedNote: false,
  });

  const note = formatEscalatedNoteBody("Conversation transmise.");
  assert.deepEqual(stripAiMarkers(note), {
    text: "Conversation transmise.",
    isAi: false,
    suggestEscalate: false,
    isEscalatedNote: true,
  });
});

test("isThreadAiActive stays active with AI replies and stops after human reply or escalation", () => {
  const subject = "[Membre APZ-123456] +7 jours offerts activés (PS5)";
  const initial = [{ sender: "admin", body: "Bonjour ! Vos +7 jours sont actifs." }];
  assert.equal(isThreadAiActive(subject, initial), true);
  assert.equal(hasPendingAiEscalation(initial), false);

  const afterAi = [
    ...initial,
    { sender: "user", body: "Comment ajouter ma playlist ?" },
    { sender: "admin", body: formatAiMessageBody("Allez sur le portail.", false) },
  ];
  assert.equal(isThreadAiActive(subject, afterAi), true);
  assert.equal(hasPendingAiEscalation(afterAi), false);

  const afterAiEscalate = [
    ...afterAi,
    { sender: "user", body: "Je veux parler à un humain" },
    { sender: "admin", body: formatAiMessageBody("Cliquez ci-dessous.", true) },
  ];
  assert.equal(isThreadAiActive(subject, afterAiEscalate), true);
  assert.equal(hasPendingAiEscalation(afterAiEscalate), true);

  const afterUserEscalated = [
    ...afterAiEscalate,
    { sender: "user", body: formatEscalatedNoteBody("Transféré.") },
  ];
  assert.equal(isThreadHandedToHuman(afterUserEscalated), true);
  assert.equal(isThreadAiActive(subject, afterUserEscalated), false);
  assert.equal(hasPendingAiEscalation(afterUserEscalated), false);

  const afterHumanAdminReply = [
    ...afterAi,
    { sender: "admin", body: "Bonjour, je suis un conseiller humain." },
  ];
  assert.equal(isThreadHandedToHuman(afterHumanAdminReply), true);
  assert.equal(isThreadAiActive(subject, afterHumanAdminReply), false);
});

test("isThreadAiActive covers new catalogue/member threads without human replies and excludes Boutique orders", () => {
  const catalogueSubject = "[Membre APZ-NHDMV7] باقة VIP والعروض";
  const catalogueMsgs = [
    { sender: "user", body: "Bonjour, avez-vous un test 48h ?" },
  ];
  assert.equal(isThreadAiActive(catalogueSubject, catalogueMsgs), true);

  const afterHuman = [
    ...catalogueMsgs,
    { sender: "admin", body: "Bonjour, oui je m'en occupe." },
  ];
  assert.equal(isThreadAiActive(catalogueSubject, afterHuman), false);

  const boutiqueSubject = "[Boutique] VIP Pass 12 Months · BON-QG9C-SJ6C";
  assert.equal(
    isThreadAiActive(boutiqueSubject, [{ sender: "user", body: "Commande VIP" }]),
    false
  );
});
