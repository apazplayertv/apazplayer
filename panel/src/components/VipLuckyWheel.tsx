"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Clock,
  Copy,
  Crown,
  Gift,
  Loader2,
  MessageSquare,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { PanelLang } from "@/lib/i18n";
import {
  VIP_WHEEL_COOLDOWN_MS,
  VIP_WHEEL_PITY_TARGET,
  VIP_WHEEL_SEGMENTS,
  type WheelSpinResult,
} from "@/lib/vip-wheel";

interface VipLuckyWheelProps {
  lang: PanelLang;
  onGoToCatalog?: () => void;
  onGoToMessages?: () => void;
  onWinRefresh?: () => void;
}

const WHEEL_COPY: Record<
  PanelLang,
  {
    badge: string;
    title: string;
    subtitle: string;
    spinBtn: string;
    spinningBtn: string;
    alreadySpunBadge: string;
    winHeading: string;
    loseHeading: string;
    loseDesc: string;
    autoActivatedNote: string;
    voucherNote: string;
    bouquetNote: string;
    copyCode: string;
    copied: string;
    exploreVipBtn: string;
    openMessagesBtn: string;
    oneSpinNote: string;
    nextSpinLabel: string;
    loyaltyTitle: string;
    loyaltySub: string;
    loyaltyReady: string;
    dayUnit: string;
    noDeviceNote: string;
    errorFallback: string;
  }
> = {
  fr: {
    badge: "Roue VIP · 1 tour / jour",
    title: "Tentez de gagner votre cadeau VIP",
    subtitle:
      "Licence ApazPlayer 1 An, À Vie, Activation Android / Windows, ou Bouquet TV 1 Mois / 3 Mois offerts.",
    spinBtn: "Lancer la roue",
    spinningBtn: "La roue tourne…",
    alreadySpunBadge: "Rechargement en cours",
    winHeading: "Félicitations ! Vous avez gagné :",
    loseHeading: "Pas de chance aujourd'hui !",
    loseDesc:
      "Revenez demain pour retenter votre chance ! En attendant, découvrez vos offres exclusives Membres VIP juste en dessous.",
    autoActivatedNote:
      "Votre licence vient d'être activée automatiquement sur votre appareil ! Appuyez sur « Actualiser » dans ApazPlayer.",
    voucherNote:
      "Copiez ce code d'activation et saisissez-le dans le Portail Client sur votre téléphone Android ou PC Windows.",
    bouquetNote:
      "Votre Bouquet TV offert sera activé sous 24 heures (inutile de recharger votre application ou votre panel). Notre équipe VIP a été alertée automatiquement avec votre code gagnant — vous pourrez suivre l'activation dans vos Messages VIP.",
    copyCode: "Copier le code",
    copied: "Copié !",
    exploreVipBtn: "Découvrir les offres VIP",
    openMessagesBtn: "Ouvrir mes Messages VIP",
    oneSpinNote: "1 tour gratuit chaque jour · Cadeau garanti au 7ᵉ essai",
    nextSpinLabel: "Prochain essai dans",
    loyaltyTitle: "Fidélité",
    loyaltySub: "Cadeau garanti au 7ᵉ essai !",
    loyaltyReady: "Ce tour est 100 % gagnant garanti !",
    dayUnit: "j",
    noDeviceNote:
      "Connectez-vous depuis le Portail Client (QR code) ou avec votre Code Membre APZ-XXXXXX pour jouer.",
    errorFallback: "Impossible de lancer la roue pour le moment.",
  },
  en: {
    badge: "VIP Wheel · 1 Spin / Day",
    title: "Spin to win your VIP prize",
    subtitle:
      "1-Year or Lifetime ApazPlayer License, Android / Windows Activation, or 1-Month / 3-Month TV Package.",
    spinBtn: "Spin the Wheel",
    spinningBtn: "Spinning…",
    alreadySpunBadge: "Recharging next spin",
    winHeading: "Congratulations! You won:",
    loseHeading: "No luck today!",
    loseDesc:
      "Come back tomorrow to try your luck again! Meanwhile, explore your exclusive VIP Member offers right below.",
    autoActivatedNote:
      "Your license has been automatically activated on your device! Press Refresh inside ApazPlayer.",
    voucherNote:
      "Copy this activation code and redeem it in the Client Portal on your Android device or Windows PC.",
    bouquetNote:
      "Your free TV Package will be activated within 24 hours (no need to keep refreshing your app or portal). Our VIP team has been automatically notified with your winning code — you can follow the activation in your VIP Messages.",
    copyCode: "Copy code",
    copied: "Copied!",
    exploreVipBtn: "Explore VIP Offers",
    openMessagesBtn: "Open VIP Messages",
    oneSpinNote: "1 free spin every day · Guaranteed prize on 7th spin",
    nextSpinLabel: "Next spin in",
    loyaltyTitle: "Loyalty",
    loyaltySub: "Guaranteed prize on 7th spin!",
    loyaltyReady: "This spin is 100% guaranteed to win!",
    dayUnit: "d",
    noDeviceNote:
      "Sign in from the Client Portal (QR code) or with your APZ-XXXXXX Member Code to spin.",
    errorFallback: "Unable to spin the wheel right now.",
  },
  es: {
    badge: "Ruleta VIP · 1 giro / día",
    title: "Gira y gana tu regalo VIP",
    subtitle:
      "Licencia ApazPlayer 1 Año o De por vida, Activación Android / Windows, o Paquete TV de 1 o 3 Meses gratis.",
    spinBtn: "Girar la ruleta",
    spinningBtn: "Girando…",
    alreadySpunBadge: "Recargando próximo giro",
    winHeading: "¡Felicidades! Has ganado:",
    loseHeading: "¡Sin suerte hoy!",
    loseDesc:
      "¡Vuelve mañana para intentarlo de nuevo! Mientras tanto, descubre tus ofertas VIP justo debajo.",
    autoActivatedNote:
      "¡Tu licencia se activó automáticamente en tu dispositivo! Pulsa Actualizar en ApazPlayer.",
    voucherNote:
      "Copia este código de activación y úsalo en el Portal Cliente en tu Android o PC Windows.",
    bouquetNote:
      "Tu Paquete TV gratis se activará en un plazo máximo de 24 horas (no hace falta recargar la app ni el panel). Nuestro equipo VIP ya recibió tu código ganador — podrás seguir la activación en tus Mensajes VIP.",
    copyCode: "Copiar código",
    copied: "¡Copiado!",
    exploreVipBtn: "Ver ofertas VIP",
    openMessagesBtn: "Abrir Mensajes VIP",
    oneSpinNote: "1 giro gratis cada día · Premio garantizado en el 7.º intento",
    nextSpinLabel: "Próximo intento en",
    loyaltyTitle: "Fidelidad",
    loyaltySub: "¡Premio garantizado en el 7.º giro!",
    loyaltyReady: "¡Este giro tiene premio 100 % garantizado!",
    dayUnit: "d",
    noDeviceNote:
      "Inicia sesión desde el Portal Cliente (código QR) o con tu Código Miembro APZ-XXXXXX para jugar.",
    errorFallback: "No se pudo girar la ruleta ahora mismo.",
  },
  pt: {
    badge: "Roleta VIP · 1 giro / dia",
    title: "Gire para ganhar seu prêmio VIP",
    subtitle:
      "Licença ApazPlayer 1 Ano ou Vitalícia, Ativação Android / Windows, ou Pacote TV de 1 ou 3 Meses grátis.",
    spinBtn: "Girar a roleta",
    spinningBtn: "Girando…",
    alreadySpunBadge: "Recarregando próximo giro",
    winHeading: "Parabéns! Você ganhou:",
    loseHeading: "Sem sorte hoje!",
    loseDesc:
      "Volte amanhã para tentar novamente! Enquanto isso, confira suas ofertas VIP logo abaixo.",
    autoActivatedNote:
      "Sua licença foi ativada automaticamente no seu dispositivo! Pressione Atualizar no ApazPlayer.",
    voucherNote:
      "Copie este código de ativação e use-o no Portal do Cliente no seu Android ou PC Windows.",
    bouquetNote:
      "Seu Pacote TV grátis será ativado em até 24 horas (não precisa ficar recarregando o app ou o painel). Nossa equipe VIP já recebeu seu código premiado — você pode acompanhar a ativação em suas Mensagens VIP.",
    copyCode: "Copiar código",
    copied: "Copiado!",
    exploreVipBtn: "Ver ofertas VIP",
    openMessagesBtn: "Abrir Mensagens VIP",
    oneSpinNote: "1 giro grátis por dia · Prêmio garantido no 7.º giro",
    nextSpinLabel: "Próxima tentativa em",
    loyaltyTitle: "Fidelidade",
    loyaltySub: "Prêmio garantido no 7.º giro!",
    loyaltyReady: "Este giro tem prêmio 100% garantido!",
    dayUnit: "d",
    noDeviceNote:
      "Entre pelo Portal do Cliente (QR code) ou com seu Código de Membro APZ-XXXXXX para jogar.",
    errorFallback: "Não foi possível girar a roleta agora.",
  },
  ar: {
    badge: "عجلة VIP · دورة يومياً",
    title: "أدر العجلة واربح هديتك VIP",
    subtitle:
      "ترخيص ApazPlayer سنة أو مدى الحياة، تفعيل Android / Windows، أو باقة TV مجانية لشهر أو 3 أشهر.",
    spinBtn: "أدر العجلة",
    spinningBtn: "جاري التدوير…",
    alreadySpunBadge: "إعادة الشحن للمحاولة القادمة",
    winHeading: "مبروك! لقد ربحت:",
    loseHeading: "حظ أوفر اليوم!",
    loseDesc:
      "عد غداً لتجربة حظك من جديد! وفي الأثناء استكشف عروض الأعضاء الحصرية في الأسفل.",
    autoActivatedNote:
      "تم تفعيل ترخيصك تلقائياً على جهازك! اضغط على تحديث داخل ApazPlayer.",
    voucherNote:
      "انسخ رمز التفعيل هذا واستخدمه في بوابة العميل على هاتفك Android أو جهاز Windows.",
    bouquetNote:
      "سيتم تفعيل باقة TV المجانية خلال 24 ساعة (لا داعي لإعادة تحميل التطبيق أو البوابة). تم إشعار فريق VIP تلقائياً برمز الفوز الخاص بك — يمكنك متابعة التفعيل في رسائل VIP.",
    copyCode: "نسخ الرمز",
    copied: "تم النسخ!",
    exploreVipBtn: "استكشف عروض VIP",
    openMessagesBtn: "فتح رسائل VIP",
    oneSpinNote: "دورة مجانية كل يوم · هدية مضمونة في المحاولة 7",
    nextSpinLabel: "المحاولة القادمة خلال",
    loyaltyTitle: "الولاء",
    loyaltySub: "هدية مضمونة في المحاولة السابعة!",
    loyaltyReady: "هذه الدورة مضمونة الفوز 100%!",
    dayUnit: "ي",
    noDeviceNote:
      "سجّل الدخول عبر بوابة العميل (رمز QR) أو برمز العضو APZ-XXXXXX للعب.",
    errorFallback: "تعذر تدوير العجلة حالياً.",
  },
  ja: {
    badge: "VIPルーレット・毎日1回無料",
    title: "VIPルーレットで豪華特典を当てよう",
    subtitle:
      "ApazPlayer 1年・永久ライセンス、Android / Windows有効化、またはTVパック1ヶ月・3ヶ月無料。",
    spinBtn: "ルーレットを回す",
    spinningBtn: "回転中…",
    alreadySpunBadge: "次回までチャージ中",
    winHeading: "おめでとうございます！当選しました：",
    loseHeading: "今日はハズレでした！",
    loseDesc:
      "明日またチャレンジしてください！その間に、すぐ下のVIP会員限定特典をチェックできます。",
    autoActivatedNote:
      "お使いのデバイスにライセンスが自動適用されました！ApazPlayerで「更新」を押してください。",
    voucherNote:
      "このアクティベーションコードをコピーして、AndroidまたはWindowsのクライアントポータルで入力してください。",
    bouquetNote:
      "無料TVパックは24時間以内に有効化されます（アプリやポータルを何度も更新する必要はありません）。当選コードはVIPチームに自動通知済みです。VIPメッセージから状況を確認できます。",
    copyCode: "コードをコピー",
    copied: "コピーしました！",
    exploreVipBtn: "VIP特典を見る",
    openMessagesBtn: "VIPメッセージを開く",
    oneSpinNote: "毎日1回無料・7回目で必ず当選",
    nextSpinLabel: "次回の挑戦まで",
    loyaltyTitle: "ロイヤルティ",
    loyaltySub: "7回目の挑戦で必ず当選！",
    loyaltyReady: "今回は100%当選確定です！",
    dayUnit: "日",
    noDeviceNote:
      "クライアントポータル（QRコード）またはメンバーコード APZ-XXXXXX でログインしてプレイしてください。",
    errorFallback: "現在ルーレットを回せません。",
  },
  zh: {
    badge: "VIP 幸运转盘 · 每日 1 次",
    title: "转动转盘赢取您的 VIP 好礼",
    subtitle:
      "免费赢取 ApazPlayer 1 年或终身许可证、Android / Windows 激活，或 1 个月 / 3 个月电视礼包。",
    spinBtn: "开始抽奖",
    spinningBtn: "转盘转动中…",
    alreadySpunBadge: "正在充能中",
    winHeading: "恭喜您！您获得了：",
    loseHeading: "今天差一点运气！",
    loseDesc:
      "明天再来试试手气吧！与此同时，您可以在下方浏览 VIP 会员专属优惠。",
    autoActivatedNote:
      "您的许可证已自动激活到您的设备上！请在 ApazPlayer 中点击“刷新”。",
    voucherNote:
      "复制此激活码，并在 Android 手机或 Windows 电脑的客户门户中兑换使用。",
    bouquetNote:
      "您的免费电视礼包将在 24 小时内激活（无需反复刷新应用或面板）。我们的 VIP 团队已自动收到您的中奖码 — 您可以在 VIP 消息中跟踪激活进度。",
    copyCode: "复制激活码",
    copied: "已复制！",
    exploreVipBtn: "探索 VIP 优惠",
    openMessagesBtn: "打开 VIP 消息",
    oneSpinNote: "每日免费抽奖 1 次 · 第 7 次必中好礼",
    nextSpinLabel: "下次抽奖倒计时",
    loyaltyTitle: "累计进度",
    loyaltySub: "第 7 次抽奖必中好礼！",
    loyaltyReady: "本次抽奖 100% 必中！",
    dayUnit: "天",
    noDeviceNote:
      "请通过客户门户（扫描二维码）或使用您的会员码 APZ-XXXXXX 登录后参与抽奖。",
    errorFallback: "暂时无法转动转盘，请稍后再试。",
  },
  ru: {
    badge: "VIP-колесо · 1 вращение / день",
    title: "Крутите колесо и выиграйте VIP-подарок",
    subtitle:
      "Лицензия ApazPlayer на 1 год или Навсегда, активация Android / Windows или ТВ-пакет на 1 или 3 месяца бесплатно.",
    spinBtn: "Крутить колесо",
    spinningBtn: "Вращается…",
    alreadySpunBadge: "Перезарядка попытки",
    winHeading: "Поздравляем! Вы выиграли:",
    loseHeading: "Сегодня не повезло!",
    loseDesc:
      "Возвращайтесь завтра, чтобы испытать удачу снова! А пока посмотрите эксклюзивные VIP-предложения ниже.",
    autoActivatedNote:
      "Ваша лицензия автоматически активирована на вашем устройстве! Нажмите «Обновить» в ApazPlayer.",
    voucherNote:
      "Скопируйте этот код активации и примените его в Клиентском портале на устройстве Android или ПК Windows.",
    bouquetNote:
      "Ваш бесплатный ТВ-пакет будет активирован в течение 24 часов (перезагружать приложение или панель не нужно). Наша VIP-команда уже получила ваш выигрышный код — вы можете отслеживать активацию в VIP-сообщениях.",
    copyCode: "Копировать код",
    copied: "Скопировано!",
    exploreVipBtn: "Смотреть VIP-предложения",
    openMessagesBtn: "Открыть VIP-сообщения",
    oneSpinNote: "1 бесплатное вращение каждый день · Гарантированный приз на 7-й попытке",
    nextSpinLabel: "Следующая попытка через",
    loyaltyTitle: "Лояльность",
    loyaltySub: "Гарантированный приз на 7-м вращении!",
    loyaltyReady: "Это вращение на 100% выигрышное!",
    dayUnit: "д",
    noDeviceNote:
      "Войдите через Клиентский портал (QR-код) или с помощью кода участника APZ-XXXXXX, чтобы участвовать.",
    errorFallback: "Не удалось запустить колесо прямо сейчас.",
  },
  de: {
    badge: "VIP-Rad · 1 Drehung / Tag",
    title: "Drehe, um deinen VIP-Preis zu gewinnen",
    subtitle:
      "1-Jahres- oder Lebenslange ApazPlayer-Lizenz, Android / Windows-Aktivierung oder 1-Monat / 3-Monat TV-Paket.",
    spinBtn: "Drehe das Rad",
    spinningBtn: "Drehen…",
    alreadySpunBadge: "Nächste Drehung wird aufgeladen",
    winHeading: "Herzlichen Glückwunsch! Du hast gewonnen:",
    loseHeading: "Heute kein Glück!",
    loseDesc:
      "Komm morgen zurück, um dein Glück erneut zu versuchen! In der Zwischenzeit, entdecke deine exklusiven VIP-Mitgliederangebote direkt hier unten.",
    autoActivatedNote:
      "Deine Lizenz wurde automatisch auf deinem Gerät aktiviert! Drücke Aktualisieren in ApazPlayer.",
    voucherNote:
      "Kopiere diesen Aktivierungscode und löse ihn im Client-Portal auf deinem Android-Gerät oder Windows-PC ein.",
    bouquetNote:
      "Dein kostenloses TV-Paket wird innerhalb von 24 Stunden aktiviert (du musst deine App oder dein Portal nicht ständig aktualisieren). Unser VIP-Team wurde automatisch mit deinem Gewinncode benachrichtigt – du kannst die Aktivierung in deinen VIP-Nachrichten verfolgen.",
    copyCode: "Code kopieren",
    copied: "Kopiert!",
    exploreVipBtn: "VIP-Angebote erkunden",
    openMessagesBtn: "VIP-Nachrichten öffnen",
    oneSpinNote: "1 kostenlose Drehung jeden Tag · Garantierter Preis bei der 7. Drehung",
    nextSpinLabel: "Nächste Drehung in",
    loyaltyTitle: "Treue",
    loyaltySub: "Garantierter Preis bei der 7. Drehung!",
    loyaltyReady: "Diese Drehung ist 100% garantiert zu gewinnen!",
    dayUnit: "d",
    noDeviceNote:
      "Melde dich im Client-Portal (QR-Code) oder mit deinem APZ-XXXXXX-Mitgliedscode an, um zu drehen.",
    errorFallback: "Derzeit kann das Rad nicht gedreht werden.",
  },
  it: {
    badge: "Ruota VIP · 1 Giro / Giorno",
    title: "Gira per vincere il tuo premio VIP",
    subtitle:
      "Licenza ApazPlayer di 1 anno o a vita, attivazione Android / Windows, o pacchetto TV di 1 mese / 3 mesi.",
    spinBtn: "Gira la Ruota",
    spinningBtn: "Girando…",
    alreadySpunBadge: "Ricaricando il prossimo giro",
    winHeading: "Congratulazioni! Hai vinto:",
    loseHeading: "Nessuna fortuna oggi!",
    loseDesc:
      "Torna domani per riprovare la tua fortuna! Nel frattempo, esplora le tue offerte esclusive per membri VIP qui sotto.",
    autoActivatedNote:
      "La tua licenza è stata attivata automaticamente sul tuo dispositivo! Premi Aggiorna all'interno di ApazPlayer.",
    voucherNote:
      "Copia questo codice di attivazione e riscattalo nel Portale Clienti sul tuo dispositivo Android o PC Windows.",
    bouquetNote:
      "Il tuo pacchetto TV gratuito sarà attivato entro 24 ore (non è necessario continuare ad aggiornare la tua app o portale). Il nostro team VIP è stato automaticamente informato con il tuo codice vincente — puoi seguire l'attivazione nei tuoi Messaggi VIP.",
    copyCode: "Copia codice",
    copied: "Copiato!",
    exploreVipBtn: "Esplora Offerte VIP",
    openMessagesBtn: "Apri Messaggi VIP",
    oneSpinNote: "1 giro gratuito ogni giorno · Premio garantito al 7° giro",
    nextSpinLabel: "Prossimo giro tra",
    loyaltyTitle: "Fedeltà",
    loyaltySub: "Premio garantito al 7° giro!",
    loyaltyReady: "Questo giro è garantito al 100% per vincere!",
    dayUnit: "g",
    noDeviceNote:
      "Accedi dal Portale Clienti (codice QR) o con il tuo codice membro APZ-XXXXXX per girare.",
    errorFallback: "Impossibile girare la ruota in questo momento.",
  },
  nl: {
    badge: "VIP Wiel · 1 Draai / Dag",
    title: "Draai om je VIP-prijs te winnen",
    subtitle:
      "1-Jaar of Levenslange ApazPlayer Licentie, Android / Windows Activatie, of 1-Maand / 3-Maand TV Pakket.",
    spinBtn: "Draai het Wiel",
    spinningBtn: "Draaien…",
    alreadySpunBadge: "Volgende draai wordt opgeladen",
    winHeading: "Gefeliciteerd! Je hebt gewonnen:",
    loseHeading: "Vandaag geen geluk!",
    loseDesc:
      "Kom morgen terug om je geluk opnieuw te proberen! Ondertussen, ontdek je exclusieve VIP-lid aanbiedingen hier beneden.",
    autoActivatedNote:
      "Je licentie is automatisch geactiveerd op je apparaat! Druk op Vernieuwen in ApazPlayer.",
    voucherNote:
      "Kopieer deze activatiecode en los deze in bij het Klantenportaal op je Android-apparaat of Windows-PC.",
    bouquetNote:
      "Je gratis TV-pakket wordt binnen 24 uur geactiveerd (je hoeft je app of portaal niet steeds te vernieuwen). Ons VIP-team is automatisch op de hoogte gesteld met je winnende code — je kunt de activatie volgen in je VIP-berichten.",
    copyCode: "Code kopiëren",
    copied: "Gekopieerd!",
    exploreVipBtn: "Ontdek VIP Aanbiedingen",
    openMessagesBtn: "Open VIP Berichten",
    oneSpinNote: "1 gratis draai elke dag · Gegarandeerde prijs bij de 7e draai",
    nextSpinLabel: "Volgende draai in",
    loyaltyTitle: "Loyaliteit",
    loyaltySub: "Gegarandeerde prijs bij de 7e draai!",
    loyaltyReady: "Deze draai is 100% gegarandeerd om te winnen!",
    dayUnit: "d",
    noDeviceNote:
      "Log in vanuit het Klantenportaal (QR-code) of met je APZ-XXXXXX Lidcode om te draaien.",
    errorFallback: "Op dit moment kan het wiel niet gedraaid worden.",
  },
  pl: {
    badge: "Koło VIP · 1 obrót / dzień",
    title: "Zakręć, aby wygrać nagrodę VIP",
    subtitle:
      "Licencja ApazPlayer na 1 rok lub dożywotnia, aktywacja Android / Windows albo pakiet TV na 1 / 3 miesiące.",
    spinBtn: "Zakręć kołem",
    spinningBtn: "Kręcenie…",
    alreadySpunBadge: "Kolejny obrót się ładuje",
    winHeading: "Gratulacje! Wygrałeś:",
    loseHeading: "Dziś brak szczęścia!",
    loseDesc:
      "Wróć jutro i spróbuj ponownie! W międzyczasie sprawdź swoje ekskluzywne oferty VIP poniżej.",
    autoActivatedNote:
      "Twoja licencja została automatycznie aktywowana na urządzeniu! Naciśnij Odśwież w ApazPlayer.",
    voucherNote:
      "Skopiuj ten kod i wykorzystaj go w Portalu Klienta na urządzeniu Android lub PC Windows.",
    bouquetNote:
      "Twój darmowy pakiet TV zostanie aktywowany w ciągu 24 godz. Nasz zespół VIP został automatycznie powiadomiony — postęp śledzisz w Wiadomościach VIP.",
    copyCode: "Kopiuj kod",
    copied: "Skopiowano!",
    exploreVipBtn: "Odkryj oferty VIP",
    openMessagesBtn: "Otwórz wiadomości VIP",
    oneSpinNote: "1 darmowy obrót dziennie · Gwarantowana nagroda przy 7. obrocie",
    nextSpinLabel: "Następny obrót za",
    loyaltyTitle: "Lojalność",
    loyaltySub: "Gwarantowana nagroda przy 7. obrocie!",
    loyaltyReady: "Ten obrót gwarantuje wygraną w 100%!",
    dayUnit: "d",
    noDeviceNote:
      "Zaloguj się z Portalu Klienta (kod QR) lub kodem APZ-XXXXXX, aby zakręcić.",
    errorFallback: "Nie można teraz zakręcić kołem.",
  },
  tr: {
    badge: "VIP Çark · Günde 1 çevirme",
    title: "VIP ödülünüzü kazanmak için çevirin",
    subtitle:
      "1 Yıllık veya Ömür Boyu ApazPlayer Lisansı, Android / Windows aktivasyonu veya 1 / 3 Aylık TV paketi.",
    spinBtn: "Çarkı çevir",
    spinningBtn: "Dönüyor…",
    alreadySpunBadge: "Sonraki çevirme hazırlanıyor",
    winHeading: "Tebrikler! Kazandınız:",
    loseHeading: "Bugün şansınız yaver gitmedi!",
    loseDesc:
      "Yarın tekrar deneyin! Bu arada aşağıdaki özel VIP fırsatlarına göz atın.",
    autoActivatedNote:
      "Lisansınız cihazınızda otomatik olarak etkinleştirildi! ApazPlayer'da Yenile'ye basın.",
    voucherNote:
      "Bu aktivasyon kodunu kopyalayıp Android cihazınızda veya Windows PC'de Müşteri Portalında kullanın.",
    bouquetNote:
      "Ücretsiz TV paketiniz 24 saat içinde etkinleştirilecektir. VIP ekibimiz otomatik bilgilendirildi — durumu VIP Mesajlarınızda takip edebilirsiniz.",
    copyCode: "Kodu kopyala",
    copied: "Kopyalandı!",
    exploreVipBtn: "VIP tekliflerini keşfet",
    openMessagesBtn: "VIP mesajlarını aç",
    oneSpinNote: "Her gün 1 ücretsiz çevirme · 7. çevirmede garanti ödül",
    nextSpinLabel: "Sonraki çevirme",
    loyaltyTitle: "Sadakat",
    loyaltySub: "7. çevirmede garanti ödül!",
    loyaltyReady: "Bu çevirme %100 garantili kazançtır!",
    dayUnit: "g",
    noDeviceNote:
      "Çevirmek için Müşteri Portalından (QR kod) veya APZ-XXXXXX üye kodunuzla giriş yapın.",
    errorFallback: "Şu anda çark çevrilemiyor.",
  },
};

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArcSlice(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
}

function playWheelTick(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(680, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.03);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.04);
  } catch {
    // ignore audio errors
  }
}

function playWinChime(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + i * 0.09;
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  } catch {
    // ignore audio errors
  }
}

export function VipLuckyWheel({
  lang,
  onGoToCatalog,
  onGoToMessages,
  onWinRefresh,
}: VipLuckyWheelProps) {
  const copy = WHEEL_COPY[lang] || WHEEL_COPY.fr;
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [eligible, setEligible] = useState(false);
  const [noDevice, setNoDevice] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [result, setResult] = useState<WheelSpinResult | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [confettiActive, setConfettiActive] = useState(false);
  const [remainingMs, setRemainingMs] = useState<number>(0);
  const [totalSpins, setTotalSpins] = useState<number>(0);
  const [hasEverWon, setHasEverWon] = useState<boolean>(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    if (!result?.next_spin_at) {
      setRemainingMs(0);
      return;
    }
    const targetMs = new Date(result.next_spin_at).getTime();
    const updateRemaining = () => {
      const diff = targetMs - Date.now();
      if (diff <= 0) {
        setRemainingMs(0);
        setEligible(true);
        setShowResult(false);
        setResult(null);
      } else {
        setRemainingMs(diff);
      }
    };
    updateRemaining();
    const interval = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(interval);
  }, [result?.next_spin_at]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/vip/wheel", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setTotalSpins(Number(data.total_spins || 0));
        setHasEverWon(Boolean(data.has_ever_won));
        if (data.spin) {
          const spin = data.spin as WheelSpinResult;
          setResult(spin);
          setShowResult(true);
          setEligible(false);
          const sliceAngle = 360 / VIP_WHEEL_SEGMENTS.length;
          const centerAngle = spin.segment_index * sliceAngle + sliceAngle / 2;
          setRotation(360 - centerAngle);
        } else if (data.reason === "no_device") {
          setNoDevice(true);
          setEligible(false);
        } else {
          setEligible(Boolean(data.eligible));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
      clearTimers();
    };
  }, [clearTimers]);

  async function handleSpin() {
    if (spinning || !eligible) return;
    setErrorMsg("");
    setSpinning(true);
    setShowResult(false);

    if (soundOn && typeof window !== "undefined") {
      try {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtor && !audioCtxRef.current) {
          audioCtxRef.current = new AudioCtor();
        }
        if (audioCtxRef.current?.state === "suspended") {
          audioCtxRef.current.resume().catch(() => {});
        }
      } catch {
        // ignore
      }
    }

    try {
      const res = await fetch("/api/vip/wheel", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || copy.errorFallback);
        setSpinning(false);
        return;
      }

      const spin = data as WheelSpinResult;
      const sliceAngle = 360 / VIP_WHEEL_SEGMENTS.length;
      const centerAngle = spin.segment_index * sliceAngle + sliceAngle / 2;
      // Subtle random jitter within +/- 12 deg so the needle lands naturally inside the slice
      const jitter = (Math.random() - 0.5) * 20;
      const targetMod = (360 - centerAngle + jitter + 360) % 360;
      const spinsCount = 6;
      const nextRotation = spinsCount * 360 + targetMod;

      setRotation(nextRotation);
      setEligible(false);
      setResult(spin);

      // Schedule decelerating mechanical tick sounds over 5.1s
      clearTimers();
      if (soundOn && audioCtxRef.current) {
        const tickTimes = [
          120, 210, 300, 395, 495, 600, 710, 830, 960, 1100, 1255, 1425, 1610,
          1815, 2040, 2290, 2565, 2875, 3220, 3610, 4060, 4580,
        ];
        tickTimes.forEach((ms) => {
          const id = window.setTimeout(() => {
            playWheelTick(audioCtxRef.current);
          }, ms);
          timersRef.current.push(id);
        });
      }

      const endTimer = window.setTimeout(() => {
        setSpinning(false);
        setShowResult(true);
        setTotalSpins(spin.total_spins);
        setHasEverWon(spin.has_ever_won);
        const isWin = spin.prize_key !== "lose";
        if (isWin) {
          setConfettiActive(true);
          if (soundOn) playWinChime(audioCtxRef.current);
          onWinRefresh?.();
          const cTimer = window.setTimeout(() => setConfettiActive(false), 4200);
          timersRef.current.push(cTimer);
        }
      }, 5250);
      timersRef.current.push(endTimer);
    } catch {
      setErrorMsg(copy.errorFallback);
      setSpinning(false);
    }
  }

  function handleCopy(text: string) {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  const sliceAngle = 360 / VIP_WHEEL_SEGMENTS.length;
  const prizeSegment = result
    ? VIP_WHEEL_SEGMENTS.find((s) => s.key === result.prize_key)
    : null;
  const isWin = Boolean(result && result.prize_key !== "lose");
  const isBouquetWin =
    result?.prize_key === "bouquet_1m" || result?.prize_key === "bouquet_3m";
  const displayCode = result?.voucher_code || result?.ticket_code || null;
  const loyaltyCount = Math.min(totalSpins, VIP_WHEEL_PITY_TARGET);
  const isNextSpinGuaranteed =
    !hasEverWon && eligible && totalSpins + 1 >= VIP_WHEEL_PITY_TARGET;

  const cdDays = Math.floor(remainingMs / 86_400_000);
  const cdHours = Math.floor((remainingMs % 86_400_000) / 3_600_000);
  const cdMins = Math.floor((remainingMs % 3_600_000) / 60_000);
  const cdSecs = Math.floor((remainingMs % 60_000) / 1000);
  const cooldownPct = Math.max(
    4,
    Math.min(100, Math.round(((VIP_WHEEL_COOLDOWN_MS - remainingMs) / VIP_WHEEL_COOLDOWN_MS) * 100))
  );
  const pad2 = (n: number) => String(n).padStart(2, "0");

  if (loadingStatus) {
    return (
      <section className="rounded-3xl border border-amber-400/30 bg-[#070f1f]/90 p-6 text-center">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-amber-300" />
      </section>
    );
  }

  return (
    <section
      id="vip-lucky-wheel"
      className="relative overflow-hidden rounded-3xl border border-amber-400/40 bg-gradient-to-br from-[#0b152a] via-[#070e1d] to-[#130d05] p-5 shadow-[0_25px_80px_-20px_rgba(245,158,11,0.28)] sm:p-8"
    >
      {/* Ambient gold glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-amber-400/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#40baff]/12 blur-3xl"
      />

      {/* Confetti burst overlay on win */}
      {confettiActive && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
        >
          {Array.from({ length: 28 }).map((_, idx) => {
            const colors = ["#fbbf24", "#38bdf8", "#34d399", "#a78bfa", "#fde68a"];
            const left = `${(idx * 37) % 100}%`;
            const delay = `${(idx % 7) * 0.12}s`;
            const duration = `${2.2 + (idx % 5) * 0.35}s`;
            return (
              <span
                key={idx}
                className="absolute top-0 h-2.5 w-2 rounded-sm animate-bounce"
                style={{
                  left,
                  backgroundColor: colors[idx % colors.length],
                  animationDelay: delay,
                  animationDuration: duration,
                  transform: `translateY(${(idx % 6) * 35}px) rotate(${idx * 25}deg)`,
                }}
              />
            );
          })}
        </div>
      )}

      <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
        {/* Left: Interactive SVG Wheel */}
        <div className="flex flex-col items-center lg:col-span-6">
          <div className="relative flex items-center justify-center">
            {/* Top golden pointer */}
            <div
              aria-hidden="true"
              className="absolute -top-3.5 left-1/2 z-20 -translate-x-1/2 drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
            >
              <svg width="34" height="38" viewBox="0 0 34 38">
                <defs>
                  <linearGradient id="pointerGold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fef08a" />
                    <stop offset="55%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#b45309" />
                  </linearGradient>
                </defs>
                <path
                  d="M17 36 L3 8 Q17 0 31 8 Z"
                  fill="url(#pointerGold)"
                  stroke="#fffbeb"
                  strokeWidth="2"
                />
                <circle cx="17" cy="11" r="4" fill="#140e02" />
              </svg>
            </div>

            {/* Outer metallic rim + LED bulbs */}
            <div className="relative h-[300px] w-[300px] rounded-full p-2.5 shadow-[0_0_45px_-8px_rgba(251,191,36,0.45)] sm:h-[340px] sm:w-[340px]"
              style={{
                background:
                  "conic-gradient(from 0deg, #fef08a, #d97706, #fef08a, #b45309, #fef08a, #d97706, #fef08a)",
              }}
            >
              {/* 16 LED dots around the rim */}
              {Array.from({ length: 16 }).map((_, i) => {
                const angle = (i * 360) / 16;
                const rad = ((angle - 90) * Math.PI) / 180;
                const left = 50 + 48.2 * Math.cos(rad);
                const top = 50 + 48.2 * Math.sin(rad);
                const isLit = spinning ? i % 2 === 0 : i % 2 === 1;
                return (
                  <span
                    key={i}
                    aria-hidden="true"
                    className={`pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                      isLit
                        ? "bg-amber-100 shadow-[0_0_8px_#fef08a]"
                        : "bg-amber-500/70"
                    } ${spinning ? "animate-ping" : "animate-pulse"}`}
                    style={{
                      left: `${left}%`,
                      top: `${top}%`,
                      animationDelay: `${i * 90}ms`,
                    }}
                  />
                );
              })}

              {/* Rotating Wheel SVG */}
              <div
                className="h-full w-full overflow-hidden rounded-full bg-[#060d1c] ring-4 ring-[#1a1306]"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transition: spinning
                    ? "transform 5.2s cubic-bezier(0.12, 0.85, 0.18, 1)"
                    : "none",
                }}
              >
                <svg viewBox="0 0 320 320" className="h-full w-full">
                  {VIP_WHEEL_SEGMENTS.map((seg) => {
                    const start = seg.index * sliceAngle;
                    const end = start + sliceAngle;
                    const mid = start + sliceAngle / 2;
                    const labels = seg.shortLabel[lang] || seg.shortLabel.fr;
                    const pos = polarToCartesian(160, 160, 106, mid);
                    return (
                      <g key={seg.index}>
                        <path
                          d={describeArcSlice(160, 160, 160, start, end)}
                          fill={seg.fill}
                          stroke="#1e293b"
                          strokeWidth="1.5"
                        />
                        <g
                          transform={`translate(${pos.x}, ${pos.y}) rotate(${mid})`}
                        >
                          <text
                            x="0"
                            y="-5"
                            textAnchor="middle"
                            fill={seg.textColor}
                            fontSize={seg.isWin ? "11.5" : "10"}
                            fontWeight={seg.isWin ? "800" : "600"}
                            fontFamily="system-ui, -apple-system, sans-serif"
                          >
                            {labels[0]}
                          </text>
                          <text
                            x="0"
                            y="9"
                            textAnchor="middle"
                            fill={seg.textColor}
                            fontSize={seg.isWin ? "11.5" : "10"}
                            fontWeight={seg.isWin ? "800" : "600"}
                            fontFamily="system-ui, -apple-system, sans-serif"
                          >
                            {labels[1]}
                          </text>
                        </g>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Center Spin Hub */}
              <button
                type="button"
                disabled={!eligible || spinning}
                onClick={handleSpin}
                aria-label={copy.spinBtn}
                className={`absolute left-1/2 top-1/2 z-20 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-amber-100 bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 text-[#140e02] shadow-[0_0_24px_rgba(251,191,36,0.7)] transition ${
                  eligible && !spinning
                    ? "cursor-pointer hover:scale-105 active:scale-95"
                    : "cursor-default opacity-90"
                }`}
              >
                <Crown className="h-7 w-7" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Copy, CTA, and Result */}
        <div className="space-y-4 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-400/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
              <Gift className="h-3.5 w-3.5 text-amber-300" />
              {showResult ? copy.alreadySpunBadge : copy.badge}
            </span>
            <button
              type="button"
              onClick={() => setSoundOn((s) => !s)}
              className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-[#9bb3ce] transition hover:bg-white/10 hover:text-white"
              aria-label="Toggle sound"
            >
              {soundOn ? (
                <Volume2 className="h-3.5 w-3.5 text-amber-300" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span>{soundOn ? "Audio" : "Mute"}</span>
            </button>
          </div>

          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {copy.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#b6cae2]">
              {copy.subtitle}
            </p>
          </div>

          {/* Prize pills preview */}
          <div className="flex flex-wrap gap-2">
            {VIP_WHEEL_SEGMENTS.filter((s) => s.isWin).map((seg) => (
              <span
                key={seg.key}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-[#e2eefb]"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: seg.fill }}
                />
                {seg.title[lang] || seg.title.fr}
              </span>
            ))}
          </div>

          {/* Loyalty 7th-spin guaranteed gauge (shown until first win) */}
          {!hasEverWon && !noDevice && (
            <div className="space-y-1.5 rounded-2xl border border-amber-400/25 bg-[#050c19]/70 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-amber-200">
                  {copy.loyaltyTitle} : {loyaltyCount} / {VIP_WHEEL_PITY_TARGET}
                </span>
                <span className="font-semibold text-[#b8cde4]">
                  {isNextSpinGuaranteed ? copy.loyaltyReady : copy.loyaltySub}
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: VIP_WHEEL_PITY_TARGET }).map((_, idx) => {
                  const filled = idx < loyaltyCount;
                  const isFinal = idx === VIP_WHEEL_PITY_TARGET - 1;
                  return (
                    <span
                      key={idx}
                      className={`h-2 rounded-full transition-all ${
                        filled
                          ? "bg-gradient-to-r from-amber-300 to-amber-500 shadow-[0_0_8px_rgba(251,191,36,0.5)]"
                          : isFinal
                            ? "border border-amber-400/50 bg-amber-400/15"
                            : "bg-white/10"
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-200">
              {errorMsg}
            </div>
          )}

          {noDevice && !showResult && (
            <div className="rounded-2xl border border-white/15 bg-white/5 p-4 text-xs leading-relaxed text-[#b6cae2]">
              {copy.noDeviceNote}
            </div>
          )}

          {/* Spin Button */}
          {!showResult && !noDevice && (
            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={!eligible || spinning}
                onClick={handleSpin}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500 px-6 py-4 text-base font-extrabold text-[#140e02] shadow-[0_12px_35px_-10px_rgba(251,191,36,0.75)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {spinning ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    {copy.spinningBtn}
                  </>
                ) : (
                  <>
                    <Sparkles className="h-5 w-5" />
                    {copy.spinBtn}
                  </>
                )}
              </button>
              <p className="text-center text-[11px] text-[#8fa7c4]">
                {copy.oneSpinNote}
              </p>
            </div>
          )}

          {/* Result Card */}
          {showResult && result && (
            <div
              className={`space-y-3 rounded-2xl border p-4 sm:p-5 ${
                isWin
                  ? "border-amber-400/55 bg-amber-400/12"
                  : "border-white/15 bg-white/5"
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    isWin
                      ? "bg-amber-400/25 text-amber-200"
                      : "bg-white/10 text-[#9bb3ce]"
                  }`}
                >
                  {isWin ? (
                    <Trophy className="h-5 w-5" />
                  ) : (
                    <Gift className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-200">
                    {isWin ? copy.winHeading : copy.loseHeading}
                  </p>
                  {isWin && prizeSegment && (
                    <p className="mt-0.5 text-lg font-extrabold text-white">
                      {prizeSegment.title[lang] || prizeSegment.title.fr}
                    </p>
                  )}
                  <p className="mt-1 text-xs leading-relaxed text-[#c6d8ec]">
                    {!isWin
                      ? copy.loseDesc
                      : isBouquetWin
                        ? copy.bouquetNote
                        : result.auto_activated
                          ? copy.autoActivatedNote
                          : copy.voucherNote}
                  </p>
                </div>
              </div>

              {isWin && displayCode && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-[#050c19]/80 px-3.5 py-2.5">
                  <span
                    dir="ltr"
                    className="mac-mono text-sm font-extrabold tracking-wider text-amber-200"
                  >
                    {displayCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(displayCode)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400/20 px-3 py-1.5 text-xs font-bold text-amber-100 transition hover:bg-amber-400/30"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        {copy.copied}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        {copy.copyCode}
                      </>
                    )}
                  </button>
                </div>
              )}

              {remainingMs > 0 && (
                <div className="space-y-2 rounded-xl border border-white/10 bg-[#050c19]/75 px-3.5 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#9fb8d4]">
                      <Clock className="h-3.5 w-3.5 text-amber-300" />
                      {copy.nextSpinLabel}
                    </span>
                    <span
                      dir="ltr"
                      className="mac-mono font-extrabold tracking-wide text-amber-200"
                    >
                      {cdDays > 0 ? `${cdDays}${copy.dayUnit} ` : ""}
                      {pad2(cdHours)}h {pad2(cdMins)}m {pad2(cdSecs)}s
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-[#40baff] transition-all duration-1000"
                      style={{ width: `${cooldownPct}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {isBouquetWin && onGoToMessages && (
                  <button
                    type="button"
                    onClick={onGoToMessages}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-200 to-amber-500 px-4 py-2 text-xs font-extrabold text-[#140e02] transition hover:brightness-105"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    {copy.openMessagesBtn}
                  </button>
                )}
                {onGoToCatalog && (
                  <button
                    type="button"
                    onClick={onGoToCatalog}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/15"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                    {copy.exploreVipBtn}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
