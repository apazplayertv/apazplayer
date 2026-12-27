"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, Loader2, Send, Sparkles, UserCheck } from "lucide-react";
import type { PanelLang } from "@/lib/i18n";

interface TriageMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface TriageCopy {
  badge: string;
  title: string;
  subtitle: string;
  subtitleUnlocked: string;
  welcome: string;
  placeholder: string;
  sendLabel: string;
  escalateTitle: string;
  escalateSub: string;
  escalateBtn: string;
  transferIntro: string;
  transferAiNote: string;
  transferTranscriptHeader: string;
  directTeamLink: string;
  clientLabel: string;
  assistantLabel: string;
  errNetwork: string;
  chips: Array<{ label: string; query: string }>;
  vipChip: { label: string; query: string };
}

const COPY: Record<PanelLang, TriageCopy> = {
  fr: {
    badge: "Assistant ApazPlayer · Réponse rapide",
    title: "Besoin d'aide sur ApazPlayer ?",
    subtitle:
      "Posez votre question à l'Assistant ApazPlayer (TV, PS5, Windows, activation, playlist…). Si besoin, vous pourrez passer directement à un conseiller.",
    subtitleUnlocked:
      "Posez votre question à l'Assistant ApazPlayer (TV, PS5, Windows, activation, playlist, Pass VIP 3/6/12 mois…). Si besoin, vous pourrez passer directement à un conseiller.",
    welcome:
      "Bonjour ! Je suis l'Assistant ApazPlayer. Dites-moi quel appareil vous utilisez (PS5, Smart TV, Windows, Android…) et ce qu'il se passe, on regarde ça ensemble.",
    placeholder: "Écrivez votre question (TV, PS5, Windows, playlist…)",
    sendLabel: "Envoyer",
    escalateTitle: "Besoin de notre équipe ?",
    escalateSub: "Écrivez directement à un conseiller humain (nous recevons le résumé automatiquement).",
    escalateBtn: "Contacter l'équipe humaine",
    transferIntro: "Bonjour,\n\nJe souhaite échanger avec un conseiller concernant ma demande :",
    transferAiNote: "Contexte : j'ai d'abord échangé avec l'Assistant ApazPlayer.",
    transferTranscriptHeader: "--- Résumé de l'échange avec l'Assistant ApazPlayer ---",
    directTeamLink: "Écrire directement à l'équipe humaine",
    clientLabel: "Client",
    assistantLabel: "Assistant ApazPlayer",
    errNetwork: "Erreur réseau. Réessayez dans un instant.",
    chips: [
      { label: "PS5 · Activation / Playlist", query: "Comment activer ApazPlayer et ajouter ma playlist sur PS5 ?" },
      { label: "Smart TV · Activation / Bug", query: "J'ai un souci d'activation ou de lecture sur ma Smart TV" },
      { label: "Windows · Installation", query: "Comment installer et activer ApazPlayer sur Windows ?" },
      { label: "Playlist M3U / Xtream", query: "Ma playlist M3U ou Xtream ne charge pas sur ApazPlayer" },
    ],
    vipChip: { label: "Pass VIP (3, 6 ou 12 mois)", query: "J'ai une question sur les Pass VIP 3, 6 et 12 mois" },
  },
  en: {
    badge: "ApazPlayer Assistant · Quick help",
    title: "Need help with ApazPlayer?",
    subtitle:
      "Ask the ApazPlayer Assistant first (Smart TV, PS5, Windows, activation, playlists…). If needed, you can switch straight to an advisor.",
    subtitleUnlocked:
      "Ask the ApazPlayer Assistant first (Smart TV, PS5, Windows, activation, playlists, 3/6/12-month VIP Passes…). If needed, you can switch straight to an advisor.",
    welcome:
      "Hey there! I'm the ApazPlayer Assistant. Tell me which device you're using (PS5, Smart TV, Windows, Android…) and what's going on, and we'll sort it out together.",
    placeholder: "Write your question (TV, PS5, Windows, playlist…)",
    sendLabel: "Send",
    escalateTitle: "Need our human team?",
    escalateSub: "Write directly to a human advisor (we receive the summary automatically).",
    escalateBtn: "Contact our human team",
    transferIntro: "Hello,\n\nI would like to speak with an advisor regarding my request:",
    transferAiNote: "Context: I first chatted with the ApazPlayer Assistant.",
    transferTranscriptHeader: "--- Summary of chat with the ApazPlayer Assistant ---",
    directTeamLink: "Write directly to our human team",
    clientLabel: "Customer",
    assistantLabel: "ApazPlayer Assistant",
    errNetwork: "Network error. Please try again.",
    chips: [
      { label: "PS5 · Activation / Playlist", query: "How do I activate ApazPlayer and add my playlist on PS5?" },
      { label: "Smart TV · Setup / Issue", query: "I have an activation or playback issue on my Smart TV" },
      { label: "Windows · Setup", query: "How do I install and activate ApazPlayer on Windows?" },
      { label: "M3U / Xtream Playlist", query: "My M3U or Xtream playlist is not loading on ApazPlayer" },
    ],
    vipChip: { label: "VIP Pass (3, 6 or 12 months)", query: "I have a question about the 3, 6, and 12-month VIP Passes" },
  },
  es: {
    badge: "Asistente IA · Respuesta instantánea",
    title: "¿Necesitas ayuda con ApazPlayer?",
    subtitle:
      "Pregunta primero a nuestro asistente IA (Smart TV, PS5, Windows, activación, playlists…). Si no puede resolverlo, te conectará con nuestro equipo.",
    subtitleUnlocked:
      "Pregunta primero a nuestro asistente IA (Smart TV, PS5, Windows, activación, playlists, Pases VIP 3/6/12 meses…). Si es necesario, te conectará con nuestro equipo.",
    welcome:
      "¡Hola! Soy el asistente IA de ApazPlayer. Dime tu dispositivo (PS5, Smart TV, Windows, Android…) y tu duda de activación o reproducción.",
    placeholder: "Describe tu problema en ApazPlayer (TV, PS5, Windows, playlist…)",
    sendLabel: "Enviar",
    escalateTitle: "¿Necesitas a nuestro equipo?",
    escalateSub: "Abre el formulario para un asesor con tu consulta ya redactada.",
    escalateBtn: "Hablar con el equipo",
    transferIntro: "Hola,\n\nMe gustaría hablar con un asesor sobre mi consulta:",
    transferAiNote: "Contexto: primero pregunté al asistente IA.",
    transferTranscriptHeader: "--- Resumen de la charla con el asistente IA ---",
    directTeamLink: "Escribir directamente al equipo humano",
    clientLabel: "Cliente",
    assistantLabel: "Asistente IA",
    errNetwork: "Error de red. Inténtalo de nuevo.",
    chips: [
      { label: "PS5 · Activación / Playlist", query: "¿Cómo activar ApazPlayer y añadir mi playlist en PS5?" },
      { label: "Smart TV · Activación / Error", query: "Tengo un problema de activación o reproducción en mi Smart TV" },
      { label: "Windows · Instalación", query: "¿Cómo instalar y activar ApazPlayer en Windows?" },
      { label: "Playlist M3U / Xtream", query: "Mi playlist M3U o Xtream no carga en ApazPlayer" },
    ],
    vipChip: { label: "Pase VIP (3, 6 o 12 meses)", query: "Tengo una pregunta sobre los Pases VIP de 3, 6 y 12 meses" },
  },
  pt: {
    badge: "Assistente IA · Resposta instantânea",
    title: "Precisa de ajuda com o ApazPlayer?",
    subtitle:
      "Pergunte primeiro ao nosso assistente de IA (Smart TV, PS5, Windows, ativação, playlists…). Se não conseguir resolver, você será redirecionado à equipe.",
    subtitleUnlocked:
      "Pergunte primeiro ao nosso assistente de IA (Smart TV, PS5, Windows, ativação, playlists, Passes VIP 3/6/12 meses…). Se necessário, você será redirecionado à equipe.",
    welcome:
      "Olá! Sou o assistente de IA do ApazPlayer. Informe seu aparelho (PS5, Smart TV, Windows, Android…) e sua dúvida de ativação ou reprodução.",
    placeholder: "Descreva seu problema no ApazPlayer (TV, PS5, Windows, playlist…)",
    sendLabel: "Enviar",
    escalateTitle: "Precisa da nossa equipe?",
    escalateSub: "Abra o formulário para um atendente com seu pedido já redigido.",
    escalateBtn: "Falar com a equipe",
    transferIntro: "Olá,\n\nGostaria de falar com um atendente sobre o meu pedido:",
    transferAiNote: "Contexto: perguntei primeiro ao assistente de IA.",
    transferTranscriptHeader: "--- Resumo da conversa com o assistente de IA ---",
    directTeamLink: "Escrever diretamente para a equipe humana",
    clientLabel: "Cliente",
    assistantLabel: "Assistente IA",
    errNetwork: "Erro de rede. Tente novamente.",
    chips: [
      { label: "PS5 · Ativação / Playlist", query: "Como ativar o ApazPlayer e adicionar minha playlist no PS5?" },
      { label: "Smart TV · Ativação / Erro", query: "Tenho um problema de ativação ou reprodução na minha Smart TV" },
      { label: "Windows · Instalação", query: "Como instalar e ativar o ApazPlayer no Windows?" },
      { label: "Playlist M3U / Xtream", query: "Minha playlist M3U ou Xtream não carrega no ApazPlayer" },
    ],
    vipChip: { label: "Passe VIP (3, 6 ou 12 meses)", query: "Tenho uma dúvida sobre os Passes VIP de 3, 6 e 12 meses" },
  },
  ar: {
    badge: "مساعد الذكاء الاصطناعي · رد فوري",
    title: "هل تحتاج مساعدة في ApazPlayer؟",
    subtitle:
      "اسأل مساعد الذكاء الاصطناعي أولاً (Smart TV، PS5، Windows، التفعيل، القوائم…). إذا تعذر الحل، سيتم تحويلك لفريقنا.",
    subtitleUnlocked:
      "اسأل مساعد الذكاء الاصطناعي أولاً (Smart TV، PS5، Windows، التفعيل، القوائم، بطاقات VIP لـ 3 و6 و12 شهراً…). سيتم تحويلك لفريقنا عند الحاجة.",
    welcome:
      "مرحباً! أنا مساعد ApazPlayer الذكي. أخبرني بجهازك (PS5، Smart TV، Windows، Android…) ومشكلتك وسأساعدك خطوة بخطوة.",
    placeholder: "اشرح مشكلتك في ApazPlayer (TV، PS5، Windows، قائمة…)",
    sendLabel: "إرسال",
    escalateTitle: "هل تحتاج إلى فريقنا البشري؟",
    escalateSub: "افتح النموذج للتواصل مع مستشار مع تجهيز رسالتك مسبقاً.",
    escalateBtn: "التواصل مع الفريق البشري",
    transferIntro: "مرحباً،\n\nأرغب في التحدث مع أحد المستشارين بخصوص طلبي:",
    transferAiNote: "سياق: طرحت سؤالي أولاً على المساعد الذكي.",
    transferTranscriptHeader: "--- ملخص المحادثة مع المساعد الذكي ---",
    directTeamLink: "التواصل مباشرة مع الفريق البشري",
    clientLabel: "العميل",
    assistantLabel: "المساعد الذكي",
    errNetwork: "خطأ في الشبكة. حاول مرة أخرى.",
    chips: [
      { label: "PS5 · التفعيل والقائمة", query: "كيف أفعّل ApazPlayer وأضيف قائمتي على PS5؟" },
      { label: "Smart TV · التفعيل", query: "لدي مشكلة تفعيل أو تشغيل على Smart TV" },
      { label: "Windows · التثبيت", query: "كيف أثبّت وأفعّل ApazPlayer على Windows؟" },
      { label: "قائمة M3U / Xtream", query: "قائمة M3U أو Xtream لا تعمل في ApazPlayer" },
    ],
    vipChip: { label: "بطاقة VIP (3، 6 أو 12 شهراً)", query: "لدي سؤال حول بطاقات VIP لمدة 3 و6 و12 شهراً" },
  },
  ja: {
    badge: "AIアシスタント · 即時サポート",
    title: "ApazPlayer でお困りですか？",
    subtitle:
      "まずはAIアシスタントにご質問ください（Smart TV、PS5、Windows、有効化、プレイリストなど）。解決できない場合は担当チームへ引き継ぎます。",
    subtitleUnlocked:
      "まずはAIアシスタントにご質問ください（Smart TV、PS5、Windows、有効化、プレイリスト、3/6/12ヶ月VIPパスなど）。必要に応じて担当チームへ引き継ぎます。",
    welcome:
      "こんにちは！ApazPlayer AIアシスタントです。ご利用の端末（PS5、Smart TV、Windows、Androidなど）とお困りの内容を教えてください。",
    placeholder: "ApazPlayer のご質問を入力（TV、PS5、Windows、プレイリスト…）",
    sendLabel: "送信",
    escalateTitle: "担当チームへのご連絡",
    escalateSub: "ご質問内容を入力済みの状態で担当スタッフへの送信画面を開きます。",
    escalateBtn: "担当チームに連絡する",
    transferIntro: "こんにちは。\n\n以下の内容について担当スタッフに相談したいです：",
    transferAiNote: "補足：先にAIアシスタントへ質問しました。",
    transferTranscriptHeader: "--- AIアシスタントとのやり取り ---",
    directTeamLink: "担当チームに直接連絡する",
    clientLabel: "お客様",
    assistantLabel: "AIアシスタント",
    errNetwork: "ネットワークエラーが発生しました。再試行してください。",
    chips: [
      { label: "PS5 · 有効化・プレイリスト", query: "PS5でApazPlayerを有効化してプレイリストを追加する方法は？" },
      { label: "Smart TV · 設定・不具合", query: "Smart TVで有効化または再生の問題があります" },
      { label: "Windows · インストール", query: "WindowsでApazPlayerをインストール・有効化する方法は？" },
      { label: "M3U / Xtream プレイリスト", query: "M3UまたはXtreamプレイリストが読み込まれません" },
    ],
    vipChip: { label: "VIPパス（3・6・12ヶ月）", query: "3・6・12ヶ月のVIPパスについて質問があります" },
  },
  zh: {
    badge: "AI 助手 · 即时解答",
    title: "使用 ApazPlayer 遇到问题？",
    subtitle:
      "请先向 AI 助手提问（智能电视、PS5、Windows、激活、播放列表等）。如无法解决，系统将为您转接人工团队。",
    subtitleUnlocked:
      "请先向 AI 助手提问（智能电视、PS5、Windows、激活、播放列表、3/6/12 个月 VIP 通行证等）。如需人工协助，将直接转接团队。",
    welcome:
      "您好！我是 ApazPlayer AI 助手。请告诉我您的设备（PS5、智能电视、Windows、Android 等）和遇到的问题，我会一步步帮您解决。",
    placeholder: "请描述您在 ApazPlayer 遇到的问题（TV、PS5、Windows、列表…）",
    sendLabel: "发送",
    escalateTitle: "需要人工团队协助？",
    escalateSub: "打开联系顾问的表单，您的咨询内容已为您预先填好。",
    escalateBtn: "联系人工团队",
    transferIntro: "您好：\n\n我希望就以下问题联系人工顾问：",
    transferAiNote: "说明：我已先向 AI 助手咨询过。",
    transferTranscriptHeader: "--- 与 AI 助手的对话摘要 ---",
    directTeamLink: "直接联系人工团队",
    clientLabel: "客户",
    assistantLabel: "AI 助手",
    errNetwork: "网络错误，请稍后重试。",
    chips: [
      { label: "PS5 · 激活 / 列表", query: "如何在 PS5 上激活 ApazPlayer 并添加播放列表？" },
      { label: "智能电视 · 激活 / 播放", query: "我的智能电视在激活或播放时遇到问题" },
      { label: "Windows · 安装激活", query: "如何在 Windows 上安装和激活 ApazPlayer？" },
      { label: "M3U / Xtream 列表", query: "我的 M3U 或 Xtream 播放列表无法加载" },
    ],
    vipChip: { label: "VIP 通行证（3/6/12 个月）", query: "我想咨询 3、6、12 个月 VIP 通行证" },
  },
  ru: {
    badge: "ИИ-ассистент · Мгновенная помощь",
    title: "Нужна помощь с ApazPlayer?",
    subtitle:
      "Сначала спросите нашего ИИ-ассистента (Smart TV, PS5, Windows, активация, плейлисты…). Если проблема не решится — вы сможете передать диалог команде.",
    subtitleUnlocked:
      "Сначала спросите нашего ИИ-ассистента (Smart TV, PS5, Windows, активация, плейлисты, VIP-пропуска на 3/6/12 мес.…). При необходимости диалог будет передан команде.",
    welcome:
      "Здравствуйте! Я ИИ-ассистент ApazPlayer. Укажите ваше устройство (PS5, Smart TV, Windows, Android…) и проблему — помогу шаг за шагом.",
    placeholder: "Опишите проблему с ApazPlayer (TV, PS5, Windows, плейлист…)",
    sendLabel: "Отправить",
    escalateTitle: "Нужна помощь специалиста?",
    escalateSub: "Откройте форму обращения к специалисту — ваш запрос уже заполнен.",
    escalateBtn: "Связаться с командой",
    transferIntro: "Здравствуйте!\n\nХочу обсудить со специалистом следующий вопрос:",
    transferAiNote: "Контекст: сначала я задал вопрос ИИ-ассистенту.",
    transferTranscriptHeader: "--- Краткая история чата с ИИ-ассистентом ---",
    directTeamLink: "Написать напрямую команде",
    clientLabel: "Клиент",
    assistantLabel: "ИИ-ассистент",
    errNetwork: "Ошибка сети. Попробуйте ещё раз.",
    chips: [
      { label: "PS5 · Активация / Плейлист", query: "Как активировать ApazPlayer и добавить плейлист на PS5?" },
      { label: "Smart TV · Настройка / Сбой", query: "Проблема с активацией или воспроизведением на Smart TV" },
      { label: "Windows · Установка", query: "Как установить и активировать ApazPlayer на Windows?" },
      { label: "Плейлист M3U / Xtream", query: "Мой плейлист M3U или Xtream не загружается" },
    ],
    vipChip: { label: "VIP-пропуск (3, 6 или 12 мес.)", query: "У меня вопрос по VIP-пропускам на 3, 6 и 12 месяцев" },
  },
  de: {
    badge: "KI-Assistent · Soforthilfe",
    title: "Brauchst du Hilfe mit ApazPlayer?",
    subtitle:
      "Frag zuerst unseren KI-Assistenten (Smart TV, PS5, Windows, Aktivierung, Playlists…). Wenn er dein Problem nicht lösen kann, wirst du an unser menschliches Team weitergeleitet.",
    subtitleUnlocked:
      "Frag zuerst unseren KI-Assistenten (Smart TV, PS5, Windows, Aktivierung, Playlists, 3/6/12-monatige VIP-Pässe…). Wenn nötig, wirst du direkt an unser Team weitergeleitet.",
    welcome:
      "Hallo! Ich bin der ApazPlayer KI-Assistent. Sag mir dein Gerät (PS5, Smart TV, Windows, Android…) und dein Aktivierungs- oder Wiedergabeproblem – ich werde dich Schritt für Schritt anleiten.",
    placeholder: "Beschreibe dein ApazPlayer-Problem (TV, PS5, Windows, Playlist…)",
    sendLabel: "Senden",
    escalateTitle: "Brauchst du unser menschliches Team?",
    escalateSub: "Öffne das Nachrichtenformular an einen Berater – deine Anfrage ist bereits vorformuliert.",
    escalateBtn: "Team kontaktieren",
    transferIntro: "Hallo,\n\nich möchte gerne mit einem Berater zu meiner Anfrage sprechen:",
    transferAiNote: "Kontext: Ich habe zuerst den KI-Assistenten gefragt.",
    transferTranscriptHeader: "--- Verlauf mit dem KI-Assistenten ---",
    directTeamLink: "Direkt an unser Team schreiben",
    clientLabel: "Kunde",
    assistantLabel: "KI-Assistent",
    errNetwork: "Netzwerkfehler. Bitte versuche es erneut.",
    chips: [
      { label: "PS5 · Aktivierung / Playlist", query: "Wie aktiviere ich ApazPlayer und füge meine Playlist auf PS5 hinzu?" },
      { label: "Smart TV · Einrichtung / Problem", query: "Ich habe ein Aktivierungs- oder Wiedergabeproblem auf meinem Smart TV" },
      { label: "Windows · Einrichtung", query: "Wie installiere und aktiviere ich ApazPlayer auf Windows?" },
      { label: "M3U / Xtream Playlist", query: "Meine M3U- oder Xtream-Playlist lädt nicht auf ApazPlayer" },
    ],
    vipChip: { label: "VIP-Pass (3, 6 oder 12 Monate)", query: "Ich habe eine Frage zu den 3, 6 und 12-monatigen VIP-Pässen" },
  },
  it: {
    badge: "Assistente AI · Aiuto immediato",
    title: "Hai bisogno di aiuto con ApazPlayer?",
    subtitle:
      "Chiedi prima al nostro assistente AI (Smart TV, PS5, Windows, attivazione, playlist…). Se non riesce a risolvere il tuo problema, verrai reindirizzato al nostro team umano.",
    subtitleUnlocked:
      "Chiedi prima al nostro assistente AI (Smart TV, PS5, Windows, attivazione, playlist, Pass VIP di 3/6/12 mesi…). Se necessario, verrai reindirizzato direttamente al nostro team.",
    welcome:
      "Ciao! Sono l'assistente AI di ApazPlayer. Dimmi il tuo dispositivo (PS5, Smart TV, Windows, Android…) e il tuo problema di attivazione o riproduzione — ti guiderò passo dopo passo.",
    placeholder: "Descrivi il tuo problema con ApazPlayer (TV, PS5, Windows, playlist…)",
    sendLabel: "Invia",
    escalateTitle: "Hai bisogno del nostro team umano?",
    escalateSub: "Apri il modulo per scrivere a un consulente con la tua richiesta già pronta.",
    escalateBtn: "Contatta il team umano",
    transferIntro: "Ciao,\n\nvorrei parlare con un consulente riguardo alla mia richiesta:",
    transferAiNote: "Contesto: ho chiesto prima all'assistente AI.",
    transferTranscriptHeader: "--- Riepilogo della chat con l'assistente AI ---",
    directTeamLink: "Scrivi direttamente al team umano",
    clientLabel: "Cliente",
    assistantLabel: "Assistente AI",
    errNetwork: "Errore di rete. Riprova per favore.",
    chips: [
      { label: "PS5 · Attivazione / Playlist", query: "Come attivo ApazPlayer e aggiungo la mia playlist su PS5?" },
      { label: "Smart TV · Configurazione / Problema", query: "Ho un problema di attivazione o riproduzione sulla mia Smart TV" },
      { label: "Windows · Configurazione", query: "Come installo e attivo ApazPlayer su Windows?" },
      { label: "M3U / Xtream Playlist", query: "La mia playlist M3U o Xtream non si carica su ApazPlayer" },
    ],
    vipChip: { label: "Pass VIP (3, 6 o 12 mesi)", query: "Ho una domanda sui Pass VIP di 3, 6 e 12 mesi" },
  },
  nl: {
    badge: "AI Assistent · Directe hulp",
    title: "Heb je hulp nodig met ApazPlayer?",
    subtitle:
      "Vraag eerst onze AI-assistent (Smart TV, PS5, Windows, activatie, afspeellijsten…). Als hij je probleem niet kan oplossen, word je doorgestuurd naar ons menselijke team.",
    subtitleUnlocked:
      "Vraag eerst onze AI-assistent (Smart TV, PS5, Windows, activatie, afspeellijsten, 3/6/12-maanden VIP-passen…). Indien nodig word je direct doorgestuurd naar ons team.",
    welcome:
      "Hallo! Ik ben de ApazPlayer AI-assistent. Vertel me je apparaat (PS5, Smart TV, Windows, Android…) en je activatie- of afspeelprobleem — ik zal je stap voor stap begeleiden.",
    placeholder: "Beschrijf je ApazPlayer-probleem (TV, PS5, Windows, afspeellijst…)",
    sendLabel: "Verzenden",
    escalateTitle: "Heb je ons menselijke team nodig?",
    escalateSub: "Open het berichtformulier naar een adviseur met je vraag al ingevuld.",
    escalateBtn: "Neem contact op met het team",
    transferIntro: "Hallo,\n\nik wil graag met een adviseur spreken over mijn vraag:",
    transferAiNote: "Context: ik heb eerst de AI-assistent gevraagd.",
    transferTranscriptHeader: "--- Samenvatting van de chat met de AI-assistent ---",
    directTeamLink: "Schrijf rechtstreeks naar ons team",
    clientLabel: "Klant",
    assistantLabel: "AI-assistent",
    errNetwork: "Netwerkfout. Probeer het opnieuw.",
    chips: [
      { label: "PS5 · Activatie / Afspeellijst", query: "Hoe activeer ik ApazPlayer en voeg ik mijn afspeellijst toe op PS5?" },
      { label: "Smart TV · Instelling / Probleem", query: "Ik heb een activatie- of afspeelprobleem op mijn Smart TV" },
      { label: "Windows · Instelling", query: "Hoe installeer en activeer ik ApazPlayer op Windows?" },
      { label: "M3U / Xtream Afspeellijst", query: "Mijn M3U- of Xtream-afspeellijst laadt niet op ApazPlayer" },
    ],
    vipChip: { label: "VIP-pas (3, 6 of 12 maanden)", query: "Ik heb een vraag over de VIP-passen van 3, 6 en 12 maanden" },
  },
  pl: {
    badge: "Asystent AI · Natychmiastowa pomoc",
    title: "Potrzebujesz pomocy z ApazPlayer?",
    subtitle:
      "Zapytaj najpierw naszego asystenta AI (Smart TV, PS5, Windows, aktywacja, listy…). Jeśli nie rozwiąże problemu, przełączymy Cię do naszego zespołu.",
    subtitleUnlocked:
      "Zapytaj najpierw naszego asystenta AI (Smart TV, PS5, Windows, aktywacja, listy, pakiety VIP Pass…). W razie potrzeby przekażemy rozmowę naszemu zespołowi.",
    welcome:
      "Cześć! Jestem asystentem AI ApazPlayer. Podaj swoje urządzenie (PS5, Smart TV, Windows, Android…) i opisz problem — przeprowadzę Cię krok po kroku.",
    placeholder: "Opisz problem z ApazPlayer (TV, PS5, Windows, lista…)",
    sendLabel: "Wyślij",
    escalateTitle: "Potrzebujesz kontaktu z zespołem?",
    escalateSub: "Otwórz formularz wiadomości do doradcy z gotowym podsumowaniem.",
    escalateBtn: "Skontaktuj się z zespołem",
    transferIntro: "Cześć,\n\nchciałbym porozmawiać z doradcą w sprawie:",
    transferAiNote: "Kontekst: najpierw pytałem asystenta AI.",
    transferTranscriptHeader: "--- Podsumowanie rozmowy z asystentem AI ---",
    directTeamLink: "Napisz bezpośrednio do zespołu",
    clientLabel: "Klient",
    assistantLabel: "Asystent AI",
    errNetwork: "Błąd sieci. Spróbuj ponownie.",
    chips: [
      { label: "PS5 · Aktywacja / Lista", query: "Jak aktywować ApazPlayer i dodać listę na PS5?" },
      { label: "Smart TV · Konfiguracja", query: "Mam problem z aktywacją lub odtwarzaniem na Smart TV" },
      { label: "Windows · Konfiguracja", query: "Jak zainstalować i aktywować ApazPlayer na Windows?" },
      { label: "Lista M3U / Xtream", query: "Moja lista M3U lub Xtream nie ładuje się w ApazPlayer" },
    ],
    vipChip: { label: "VIP Pass (3, 6 lub 12 mies.)", query: "Mam pytanie o pakiety VIP Pass na 3, 6 i 12 miesięcy" },
  },
  tr: {
    badge: "AI Asistanı · Anında yardım",
    title: "ApazPlayer ile yardıma mı ihtiyacınız var?",
    subtitle:
      "Önce AI asistanımıza sorun (Smart TV, PS5, Windows, aktivasyon, listeler…). Çözemezse sizi ekibimize yönlendireceğiz.",
    subtitleUnlocked:
      "Önce AI asistanımıza sorun (Smart TV, PS5, Windows, aktivasyon, listeler, VIP Pass…). Gerekirse doğrudan ekibimize aktarılırsınız.",
    welcome:
      "Merhaba! Ben ApazPlayer AI asistanıyım. Cihazınızı (PS5, Smart TV, Windows, Android…) ve sorununuzu yazın — size adım adım yardımcı olayım.",
    placeholder: "ApazPlayer sorununuzu yazın (TV, PS5, Windows, liste…)",
    sendLabel: "Gönder",
    escalateTitle: "Ekibimizle görüşmek ister misiniz?",
    escalateSub: "Sorunuz önceden doldurulmuş şekilde danışman mesaj formunu açın.",
    escalateBtn: "Ekiple iletişime geç",
    transferIntro: "Merhaba,\n\nşu konuda bir danışmanla görüşmek istiyorum:",
    transferAiNote: "Bağlam: önce AI asistanına sordum.",
    transferTranscriptHeader: "--- AI asistanı sohbet özeti ---",
    directTeamLink: "Doğrudan ekibimize yaz",
    clientLabel: "Müşteri",
    assistantLabel: "AI asistanı",
    errNetwork: "Ağ hatası. Lütfen tekrar deneyin.",
    chips: [
      { label: "PS5 · Aktivasyon / Liste", query: "PS5'te ApazPlayer nasıl etkinleştirilir ve liste eklenir?" },
      { label: "Smart TV · Kurulum / Sorun", query: "Smart TV'mde aktivasyon veya oynatma sorunu yaşıyorum" },
      { label: "Windows · Kurulum", query: "Windows'ta ApazPlayer nasıl kurulur ve etkinleştirilir?" },
      { label: "M3U / Xtream Listesi", query: "M3U veya Xtream listem ApazPlayer'da yüklenmiyor" },
    ],
    vipChip: { label: "VIP Pass (3, 6 veya 12 ay)", query: "3, 6 ve 12 aylık VIP Pass paketleri hakkında sorum var" },
  },
};

const URL_TOKEN_RE = /(https?:\/\/[^\s<>"']+|(?:panel\.apazplayer\.com|apazplayer\.com)(?:\/[^\s<>"']*)?)/gi;

function renderMessageContent(content: string): React.ReactNode {
  const parts = content.split(URL_TOKEN_RE);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (idx % 2 === 1) {
      const match = part.match(/^(.*?)([.,;:!?)]*)$/);
      const cleanUrl = match?.[1] || part;
      const trailing = match?.[2] || "";
      const href = /^https?:\/\//i.test(cleanUrl) ? cleanUrl : `https://${cleanUrl}`;
      return (
        <React.Fragment key={idx}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#7dede5] underline decoration-[#7dede5]/50 underline-offset-2 transition hover:text-white hover:decoration-white"
          >
            {cleanUrl}
          </a>
          {trailing}
        </React.Fragment>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function VipAiTriagePanel({
  lang,
  boutiqueUnlocked = false,
  vipIntroMode = false,
  isFullscreen = false,
  headerAction,
  onEscalate,
  onRevealVipPass,
}: {
  lang: PanelLang;
  boutiqueUnlocked?: boolean;
  vipIntroMode?: boolean;
  isFullscreen?: boolean;
  headerAction?: React.ReactNode;
  onEscalate: (payload: {
    subject: string;
    category: "support" | "activation" | "payment" | "bug" | "suggestion";
    body: string;
    aiContext?: string;
  }) => void;
  onRevealVipPass?: () => void;
}) {
  const c = COPY[lang] || COPY.fr;
  const vipWelcome =
    lang === "fr"
      ? "Bonjour ! Vous vous intéressez aux Pass VIP ? Dites-moi ce que vous recherchez (région, durée ou test 48h), et je vous débloque les options juste en dessous !"
      : lang === "es"
        ? "¡Hola! ¿Te interesan los Pases VIP? Dime qué buscas (región, duración o prueba de 48h) y te desbloqueo las opciones justo abajo."
        : lang === "pt"
          ? "Olá! Tem interesse nos Passes VIP? Diga-me o que procura (região, duração ou teste de 48h) e eu libero as opções logo abaixo!"
          : lang === "de"
            ? "Hallo! Interessierst du dich für die VIP-Pässe? Sag mir kurz, was du suchst (Region, Laufzeit oder 48h-Test), und ich schalte die Optionen direkt unten frei!"
            : lang === "it"
              ? "Ciao! Ti interessano i Pass VIP? Dimmi cosa cerchi (regione, durata o prova 48h) e ti sblocco le opzioni qui sotto!"
              : lang === "nl"
                ? "Hallo! Interesse in de VIP-passen? Vertel me wat je zoekt (regio, duur of 48u-test) en ik open de opties hieronder!"
                : lang === "ar"
                  ? "مرحباً! هل تهمك باقات VIP؟ أخبرني بما تبحث عنه (المنطقة، المدة أو تجربة 48 ساعة) وسأفتح لك الخيارات بالأسفل مباشرة!"
                  : lang === "ja"
                    ? "こんにちは！VIPパスにご興味がありますか？ご希望（地域・期間・48時間テストなど）を教えていただければ、すぐ下にプランを表示します！"
                    : lang === "zh"
                      ? "您好！您对 VIP 通行证感兴趣吗？告诉我您的需求（地区、时长或 48 小时测试），我马上在下方为您解锁选项！"
                      : lang === "ru"
                        ? "Здравствуйте! Интересуют VIP-пропуска? Напишите, что вы ищете (регион, срок или тест на 48ч), и я открою варианты прямо ниже!"
                        : "Hi! Interested in our VIP Passes? Tell me what you're looking for (region, duration, or a 48h test), and I'll unlock the options right below!";
  const activeWelcome = vipIntroMode && boutiqueUnlocked ? vipWelcome : c.welcome;
  const uid = useId().replace(/:/g, "");
  const wingGradId = `apaz-chat-wing-${uid}`;
  const bodyGradId = `apaz-chat-body-${uid}`;
  const playMaskId = `apaz-chat-play-${uid}`;
  const [messages, setMessages] = useState<TriageMsg[]>([
    { id: "welcome", role: "assistant", content: activeWelcome },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [escalationReady, setEscalationReady] = useState(false);
  const [suggestedSubject, setSuggestedSubject] = useState("");
  const [suggestedCategory, setSuggestedCategory] = useState<
    "support" | "activation" | "payment" | "bug" | "suggestion"
  >("support");
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === "welcome") {
        return [{ id: "welcome", role: "assistant", content: activeWelcome }];
      }
      return prev;
    });
  }, [activeWelcome]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, busy, escalationReady]);

  async function sendMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || busy) return;

    const history = messages
      .filter((m) => m.id !== "welcome")
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 750) }));

    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", content: text }]);
    setInput("");
    setBusy(true);

    try {
      const res = await fetch("/api/support/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text.slice(0, 600),
          lang,
          is_vip: true,
          history,
        }),
      });
      const data = await res.json().catch(() => ({}));
      const reply =
        (typeof data.reply === "string" && data.reply.trim()) ||
        (typeof data.error === "string" && data.error.trim()) ||
        c.errNetwork;

      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: "assistant", content: reply },
      ]);
      if (typeof data.suggested_subject === "string" && data.suggested_subject.trim()) {
        setSuggestedSubject(data.suggested_subject.trim());
      }
      if (
        data.suggested_category === "support" ||
        data.suggested_category === "activation" ||
        data.suggested_category === "payment" ||
        data.suggested_category === "bug" ||
        data.suggested_category === "suggestion"
      ) {
        setSuggestedCategory(data.suggested_category);
      }
      if (data.should_escalate || res.status === 429) {
        setEscalationReady(true);
      }
      if (data.show_vip_pass_panel && boutiqueUnlocked) {
        onRevealVipPass?.();
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: "assistant", content: c.errNetwork },
      ]);
      setEscalationReady(true);
    } finally {
      setBusy(false);
    }
  }

  function handleTransfer() {
    const userMessages = messages.filter((m) => m.id !== "welcome" && m.role === "user");
    const convo = messages
      .filter((m) => m.id !== "welcome")
      .slice(-8)
      .map((m) => {
        const label = m.role === "user" ? c.clientLabel : c.assistantLabel;
        const snippet = m.content.trim().slice(0, m.role === "user" ? 300 : 200);
        return `${label}: ${snippet}${m.content.trim().length > (m.role === "user" ? 300 : 200) ? "…" : ""}`;
      })
      .filter(Boolean);

    // Pre-fill a concise, editable summary so the member can validate & send in 1 click without retyping.
    const compactBullets = userMessages
      .slice(-4)
      .map((m) => {
        const snippet = m.content.trim().replace(/\s+/g, " ");
        return `• ${snippet.slice(0, 140)}${snippet.length > 140 ? "…" : ""}`;
      });
    const prefillBody =
      compactBullets.length > 0
        ? `${c.transferIntro}\n${compactBullets.join("\n")}\n\n${c.transferAiNote}`
        : "";

    onEscalate({
      subject: suggestedSubject || c.title,
      category: suggestedCategory,
      body: prefillBody,
      aiContext: convo.join("\n").slice(0, 1500),
    });
  }

  const hasUserMessages = messages.some((m) => m.role === "user");

  return (
    <div className={`flex flex-col space-y-3.5 ${isFullscreen ? "min-h-0 flex-1" : ""}`}>
      {/* Animated sky header strip with the ApazPlayer bird taking off left-to-right */}
      <div className="relative flex h-12 items-center justify-end overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-r from-[#061326]/90 via-[#0a1d36]/70 to-[#061326]/90 px-2.5 backdrop-blur-xl">
        {/* Soft aurora glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_100%,rgba(64,186,255,0.22),transparent_68%)]"
        />
        {/* Delicate luminous horizon line */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#7dede5]/45 to-transparent"
        />
        {/* Shimmering wind sweep across the strip */}
        <div
          aria-hidden="true"
          className="apaz-chat-trail-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#7dede5]/10 to-transparent"
        />
        {/* Subtle twinkling sky sparkles */}
        <span aria-hidden="true" className="apaz-chat-spark-1 pointer-events-none absolute left-[18%] top-[28%] h-1 w-1 rounded-full bg-[#c8f4ff]" />
        <span aria-hidden="true" className="apaz-chat-spark-2 pointer-events-none absolute left-[46%] top-[62%] h-1 w-1 rounded-full bg-[#7dede5]" />
        <span aria-hidden="true" className="apaz-chat-spark-3 pointer-events-none absolute left-[72%] top-[30%] h-1.5 w-1.5 rounded-full bg-[#40baff]/90" />

        {/* Flying bird + luminous slipstream trail */}
        <div aria-hidden="true" className="apaz-chat-bird-flight pointer-events-none flex items-center">
          <div className="relative mr-[-8px] h-[2px] w-24 rounded-full bg-gradient-to-r from-transparent via-[#40baff]/55 to-[#7dede5]/95 blur-[0.5px]" />
          <div className="relative h-9 w-11">
            <div className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(125,237,229,0.45)_0%,transparent_72%)] blur-md" />
            <svg
              viewBox="0 0 72 64"
              fill="none"
              className="relative h-full w-full drop-shadow-[0_0_12px_rgba(125,237,229,0.65)]"
            >
              <defs>
                <linearGradient id={wingGradId} x1="5" y1="7" x2="39" y2="40" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#C8F4FF" />
                  <stop offset="1" stopColor="#4884FF" />
                </linearGradient>
                <linearGradient id={bodyGradId} x1="62" y1="22" x2="17" y2="55" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#7DEDE5" />
                  <stop offset="0.48" stopColor="#40BAFF" />
                  <stop offset="1" stopColor="#4870F4" />
                </linearGradient>
                <mask id={playMaskId}>
                  <path fill="white" d="M0 0h72v64H0z" />
                  <path fill="black" d="m35 32 10 5-10 5z" />
                </mask>
              </defs>
              <path
                className="apaz-chat-wing"
                d="M5 7c15 2 29 10 37 22L28 38C25 24 13 18 5 7Z"
                fill={`url(#${wingGradId})`}
              />
              <path d="m5 27 24 9-8 8C14 40 9 34 5 27Z" fill="#427CEB" />
              <path
                d="m12 57 14-21 10-6 5-7c4-6 12-6 16 1l10 5-12 3c-4 10-15 17-30 18L12 57Z"
                fill={`url(#${bodyGradId})`}
                mask={`url(#${playMaskId})`}
              />
            </svg>
          </div>
        </div>

        {/* Fullscreen toggle stays crisp on top right */}
        {headerAction && (
          <div className="relative z-10 flex items-center">
            {headerAction}
          </div>
        )}
      </div>

      {/* Chat feed */}
      <div
        className={`space-y-3 overflow-y-auto rounded-2xl border border-white/[0.08] bg-gradient-to-b from-black/30 via-black/20 to-[#061326]/30 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] ${
          isFullscreen ? "min-h-0 flex-1" : "max-h-[340px]"
        }`}
      >
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex items-start gap-2.5 ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {m.role === "assistant" && (
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#7dede5]/35 bg-[#7dede5]/10 shadow-[0_0_14px_-4px_rgba(125,237,229,0.45)]">
                <img src="/apaz-bird.svg" alt="" className="h-4.5 w-4.5 object-contain" />
              </span>
            )}
            <div
              className={`max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                m.role === "user"
                  ? "rounded-br-md bg-gradient-to-r from-[#40baff] to-[#4870f4] font-medium text-[#02101f] shadow-[0_6px_20px_-8px_rgba(64,186,255,0.6)]"
                  : "rounded-bl-md border border-white/[0.1] bg-white/[0.055] text-[#e6f1fb] shadow-[0_4px_18px_-10px_rgba(0,0,0,0.6)]"
              }`}
            >
              {m.role === "assistant" ? renderMessageContent(m.content) : m.content}
            </div>
          </div>
        ))}

        {busy && (
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#7dede5]/30 bg-[#7dede5]/10">
              <img
                src="/apaz-bird.svg"
                alt="ApazPlayer"
                className="h-5 w-5 animate-pulse object-contain"
              />
            </span>
            <div className="flex flex-col gap-1.5 rounded-2xl border border-[#7dede5]/20 bg-[#7dede5]/[0.06] px-3.5 py-2.5">
              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10">
                <div className="h-full w-1/2 animate-[pulse_1.1s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-[#40baff] via-[#7dede5] to-[#40baff]" />
              </div>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick topic chips before first user message */}
      {!hasUserMessages && (
        <div className="flex flex-wrap gap-1.5">
          {[...c.chips, ...(boutiqueUnlocked ? [c.vipChip] : [])].map((chip) => (
            <button
              key={chip.label}
              type="button"
              disabled={busy}
              onClick={() => void sendMessage(chip.query)}
              className="rounded-full border border-white/12 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-[#c5d9e8] transition hover:border-[#7dede5]/40 hover:bg-[#7dede5]/10 hover:text-white disabled:opacity-50"
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}

      {/* Human escalation banner — ONLY shown when AI escalates */}
      {escalationReady && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/35 bg-amber-400/[0.08] px-4 py-3">
          <div className="min-w-0 space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200">
              <UserCheck className="h-3.5 w-3.5" />
              <span>{c.escalateTitle}</span>
            </div>
            <p className="text-[11px] text-[#c5d9e8]">{c.escalateSub}</p>
          </div>
          <button
            type="button"
            onClick={handleTransfer}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#060911] transition hover:bg-white/90"
          >
            <span>{c.escalateBtn}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Chat input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={600}
          placeholder={c.placeholder}
          className="input-apaz flex-1 rounded-full px-4 py-2.5 text-xs text-white placeholder:text-[#6e7e99]"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          aria-label={c.sendLabel}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#7dede5] text-[#02101f] transition hover:bg-[#9af5ee] disabled:opacity-40"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>

      {/* Discreet direct-to-human link after at least one user message (prevents feeling stuck with the bot) */}
      {hasUserMessages && !escalationReady && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleTransfer}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8e9bb5] underline-offset-4 transition hover:text-[#c8f4ff] hover:underline"
          >
            <span>{c.directTeamLink}</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}
