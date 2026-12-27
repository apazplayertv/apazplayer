import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hashSecret, normalizeMac } from "@/lib/crypto";
import { getMailConfig, sendSupportEmail, type MailLocale } from "@/lib/mail";
import { BONUS_HOURS } from "@/lib/vip-bonus";

function resolveChatLocale(rawLang?: string | null): MailLocale {
  const normalized = String(rawLang || "").trim().toLowerCase().slice(0, 2) as MailLocale;
  return CHAT_COPY[normalized] ? normalized : "fr";
}

type Kind = "received" | "activated" | "ending" | "followup" | "nudge";

interface Copy {
  subject: (hours: number) => string;
  headline: string;
  badge: string;
  codeLabel: string;
  text: (name: string, extra: string, hours: number) => string;
  cta: string;
}

interface ChatCopy {
  receivedSubject: (hours: number) => string;
  subject: (hours: number) => string;
  followupSubject: string;
  nudgeSubject: (hours: number) => string;
  endingSubject: (hours: number) => string;
  received: (name: string, hours: number) => string;
  activated: (name: string, endLabel: string, hours: number) => string;
  extended: (name: string, endLabel: string, hours: number) => string;
  followup: (name: string, hours: number) => string;
  nudge: (name: string, endLabel: string, hours: number) => string;
  ending: (name: string, endLabel: string, hours: number) => string;
}

const CHAT_COPY: Record<MailLocale, ChatCopy> = {
  fr: {
    receivedSubject: (h) => `Pass VIP ${h} h réservé`,
    subject: (h) => `Pass VIP ${h} h activé`,
    followupSubject: "Votre avis sur votre Pass VIP",
    nudgeSubject: (h) => `Votre Pass VIP ${h} h est actif et vous attend`,
    endingSubject: (h) => `Votre Pass VIP ${h} h arrive bientôt à expiration`,
    received: (n, h) =>
      `${n ? `Bonjour ${n}` : "Bonjour"} 👋\n\nMerci pour votre confiance ! Votre demande de Pass VIP offert de ${h} heures a bien été prise en compte.\n\nNotre équipe s'en occupe personnellement très vite et vous préviendra ici ainsi que par e-mail dès qu'il sera actif (le décompte démarre uniquement à l'activation).\n\nVous pouvez nous écrire directement dans cette conversation si vous avez la moindre question !`,
    activated: (n, e, h) =>
      `${n ? `Bonjour ${n}` : "Bonjour"} 👋\n\nVotre Pass VIP offert de ${h} heures est maintenant actif (jusqu'au ${e}) !\n\nVous pouvez ouvrir ou actualiser ApazPlayer pour en profiter dès maintenant. Si vous avez la moindre question, besoin d'aide pour configurer votre appareil ou envie de nous faire un retour, répondez-nous directement ici — notre équipe est à votre écoute !`,
    extended: (n, e, h) =>
      `${n ? `Bonjour ${n}` : "Bonjour"} 👋\n\nVotre Pass VIP a été prolongé de ${h} heures (actif jusqu'au ${e}) !\n\nN'hésitez pas à nous écrire directement ici si vous avez besoin de quoi que ce soit.`,
    followup: (n, h) =>
      `${n ? `Bonjour ${n}` : "Bonjour"} 👋\n\nVotre Pass VIP offert de ${h} heures vient de se terminer.\n\nComment s'est passée votre utilisation ? Est-ce que tout fonctionne bien sur votre appareil ?\nSi l'expérience vous a plu, vous pouvez dès maintenant passer sur un Pass VIP (3, 6 ou 12 mois) depuis votre espace membre.\n\nRépondez-nous directement ici si vous avez la moindre question, on vous répond vite !`,
    nudge: (n, e, h) =>
      `${n ? `Bonjour ${n}` : "Bonjour"} 👋\n\nUn petit message rapide : votre Pass VIP de ${h} heures est bien actif${e ? ` (jusqu'au ${e})` : ""}, mais nous avons remarqué que vous n'avez pas encore ouvert ApazPlayer depuis l'activation !\n\nCe serait dommage de le laisser passer : ouvrez ou actualisez simplement l'application pour en profiter. Et si vous rencontrez un souci ou avez besoin d'un coup de main, répondez-nous directement ici !`,
    ending: (n, e, h) =>
      `${n ? `Bonjour ${n}` : "Bonjour"} 👋\n\nPetit message d'attention : votre Pass VIP de ${h} heures se termine bientôt${e ? ` (le ${e})` : ""}.\n\nOn espère vraiment que vous en profitez bien et que tout tourne parfaitement sur votre appareil ! Si vous avez envie de continuer l'aventure avec nous, vous pouvez choisir un Pass VIP (3, 6 ou 12 mois) directement depuis votre espace membre.\n\nDites-nous simplement ici si vous avez la moindre question ou si vous voulez qu'on vous aide à choisir la formule qui vous convient le mieux !`,
  },
  en: {
    receivedSubject: (h) => `${h}h VIP Pass reserved`,
    subject: (h) => `${h}h VIP Pass active`,
    followupSubject: "How was your VIP Pass?",
    nudgeSubject: (h) => `Your ${h}h VIP Pass is active and waiting for you`,
    endingSubject: (h) => `Your ${h}h VIP Pass is ending soon`,
    received: (n, h) =>
      `${n ? `Hello ${n}` : "Hello"} 👋\n\nThank you for your trust! Your free ${h}-hour VIP Pass request has been received.\n\nOur team is taking care of it personally right away and will notify you right here and by email as soon as it's active (the countdown only starts upon activation).\n\nFeel free to reply directly in this conversation if you have any questions!`,
    activated: (n, e, h) =>
      `${n ? `Hello ${n}` : "Hello"} 👋\n\nYour free ${h}-hour VIP Pass is now active (until ${e})!\n\nYou can open or refresh ApazPlayer to enjoy it right away. If you have any questions, need help setting up your device, or want to share feedback, just reply right here — our team is happy to help!`,
    extended: (n, e, h) =>
      `${n ? `Hello ${n}` : "Hello"} 👋\n\nYour VIP Pass has been extended by ${h} hours (active until ${e})!\n\nFeel free to reply right here if you need anything.`,
    followup: (n, h) =>
      `${n ? `Hello ${n}` : "Hello"} 👋\n\nYour free ${h}-hour VIP Pass has just ended.\n\nHow has your experience been so far? Is everything working smoothly on your device?\nIf you enjoyed it, you can now continue with a 3, 6, or 12-month VIP Pass right from your member area.\n\nJust reply right here if you have any questions — we'll get right back to you!`,
    nudge: (n, e, h) =>
      `${n ? `Hello ${n}` : "Hello"} 👋\n\nQuick reminder: your ${h}-hour VIP Pass is active${e ? ` (until ${e})` : ""}, and we noticed you haven't opened ApazPlayer yet since activation!\n\nDon't miss out — simply open or refresh the app to enjoy it right away. If you need any help getting connected, just reply right here!`,
    ending: (n, e, h) =>
      `${n ? `Hello ${n}` : "Hello"} 👋\n\nJust a quick heads-up: your ${h}-hour VIP Pass will be ending soon${e ? ` (${e})` : ""}.\n\nWe hope you're really enjoying it and that everything is running smoothly on your device! If you'd like to continue the adventure with us, you can pick a 3, 6, or 12-month VIP Pass right from your member area.\n\nReply right here anytime if you have any questions or would like help choosing the best option for you!`,
  },
  es: {
    receivedSubject: (h) => `Pase VIP ${h} h reservado`,
    subject: (h) => `Pase VIP ${h} h activado`,
    followupSubject: "¿Qué tal tu Pase VIP?",
    nudgeSubject: (h) => `Tu Pase VIP de ${h} h está activo y te espera`,
    endingSubject: (h) => `Tu Pase VIP de ${h} h termina pronto`,
    received: (n, h) =>
      `${n ? `Hola ${n}` : "Hola"} 👋\n\n¡Gracias por tu confianza! Tu solicitud de Pase VIP gratuito de ${h} horas ha sido registrada.\n\nNuestro equipo se encarga personalmente muy pronto y te avisará aquí mismo y por correo electrónico en cuanto esté activo (la cuenta atrás empieza solo al activarlo).\n\nPuedes escribirnos directamente en esta conversación si tienes cualquier duda.`,
    activated: (n, e, h) =>
      `${n ? `Hola ${n}` : "Hola"} 👋\n\n¡Tu Pase VIP gratuito de ${h} horas ya está activo (hasta el ${e})!\n\nPuedes abrir o actualizar ApazPlayer para disfrutarlo ahora mismo. Si tienes alguna duda, necesitas ayuda para configurar tu dispositivo o quieres contarnos qué te parece, respóndenos directamente aquí — ¡nuestro equipo está para ayudarte!`,
    extended: (n, e, h) =>
      `${n ? `Hola ${n}` : "Hola"} 👋\n\n¡Tu Pase VIP se ha ampliado ${h} horas más (activo hasta el ${e})!\n\nEscríbenos directamente aquí si necesitas cualquier cosa.`,
    followup: (n, h) =>
      `${n ? `Hola ${n}` : "Hola"} 👋\n\nTu Pase VIP gratuito de ${h} horas acaba de terminar.\n\n¿Qué tal ha sido tu experiencia? ¿Todo funciona bien en tu dispositivo?\nSi te ha gustado, ya puedes continuar con un Pase VIP de 3, 6 o 12 meses desde tu espacio miembro.\n\nRespóndenos directamente aquí si tienes cualquier duda.`,
    nudge: (n, e, h) =>
      `${n ? `Hola ${n}` : "Hola"} 👋\n\nUn recordatorio rápido: tu Pase VIP de ${h} horas ya está activo${e ? ` (hasta el ${e})` : ""}, pero hemos visto que aún no has abierto ApazPlayer desde la activación.\n\n¡Sería una pena perdérselo! Solo abre o actualiza la aplicación para disfrutarlo. Si tienes cualquier problema, respóndenos directamente aquí.`,
    ending: (n, e, h) =>
      `${n ? `Hola ${n}` : "Hola"} 👋\n\nUn pequeño aviso con cariño: tu Pase VIP de ${h} horas termina pronto${e ? ` (el ${e})` : ""}.\n\n¡Esperamos que lo estés disfrutando mucho y que todo funcione perfecto en tu dispositivo! Si te apetece continuar la aventura con nosotros, puedes elegir un Pase VIP de 3, 6 o 12 meses desde tu espacio miembro.\n\nRespóndenos directamente aquí si tienes cualquier duda o si quieres que te ayudemos a elegir la mejor opción.`,
  },
  pt: {
    receivedSubject: (h) => `Passe VIP ${h} h reservado`,
    subject: (h) => `Passe VIP ${h} h ativado`,
    followupSubject: "Como foi seu Passe VIP?",
    nudgeSubject: (h) => `Seu Passe VIP de ${h} h está ativo e esperando por você`,
    endingSubject: (h) => `Seu Passe VIP de ${h} h termina em breve`,
    received: (n, h) =>
      `${n ? `Olá ${n}` : "Olá"} 👋\n\nObrigado pela confiança! Seu pedido de Passe VIP gratuito de ${h} horas foi recebido.\n\nNossa equipe está cuidando disso pessoalmente e avisará você por aqui e por e-mail assim que estiver ativo (a contagem começa somente na ativação).\n\nVocê pode nos responder diretamente nesta conversa se tiver qualquer dúvida!`,
    activated: (n, e, h) =>
      `${n ? `Olá ${n}` : "Olá"} 👋\n\nSeu Passe VIP gratuito de ${h} horas já está ativo (até ${e})!\n\nVocê pode abrir ou atualizar o ApazPlayer para aproveitar agora mesmo. Se tiver qualquer dúvida, precisar de ajuda para configurar seu dispositivo ou quiser enviar seu feedback, responda diretamente aqui — nossa equipe está à disposição!`,
    extended: (n, e, h) =>
      `${n ? `Olá ${n}` : "Olá"} 👋\n\nSeu Passe VIP foi prorrogado por ${h} horas (ativo até ${e})!\n\nFique à vontade para responder aqui se precisar de qualquer ajuda.`,
    followup: (n, h) =>
      `${n ? `Olá ${n}` : "Olá"} 👋\n\nSeu Passe VIP gratuito de ${h} horas acabou de terminar.\n\nComo foi sua experiência? Tudo funcionou bem no seu dispositivo?\nSe você gostou, já pode continuar com um Passe VIP de 3, 6 ou 12 meses diretamente pelo seu espaço VIP.\n\nResponda diretamente aqui se tiver qualquer dúvida!`,
    nudge: (n, e, h) =>
      `${n ? `Olá ${n}` : "Olá"} 👋\n\nUm lembrete rápido: seu Passe VIP de ${h} horas está ativo${e ? ` (até ${e})` : ""}, mas notamos que você ainda não abriu o ApazPlayer desde a ativação!\n\nAbra ou atualize o aplicativo agora para aproveitar. Se precisar de ajuda para conectar, responda diretamente aqui!`,
    ending: (n, e, h) =>
      `${n ? `Olá ${n}` : "Olá"} 👋\n\nSó um aviso rápido: seu Passe VIP de ${h} horas termina em breve${e ? ` (${e})` : ""}.\n\nEsperamos que você esteja aproveitando bastante e que tudo funcione perfeitamente no seu dispositivo! Se quiser continuar a jornada com a gente, pode escolher um Passe VIP de 3, 6 ou 12 meses direto no seu espaço VIP.\n\nResponda aqui mesmo se tiver qualquer dúvida ou precisar de ajuda!`,
  },
  ar: {
    receivedSubject: (h) => `تم حجز بطاقة VIP لمدة ${h} ساعة`,
    subject: (h) => `تم تفعيل بطاقة VIP لمدة ${h} ساعة`,
    followupSubject: "كيف كانت تجربتك مع بطاقة VIP؟",
    nudgeSubject: (h) => `بطاقة VIP لمدة ${h} ساعة نشطة وبانتظارك`,
    endingSubject: (h) => `بطاقة VIP لمدة ${h} ساعة تنتهي قريباً`,
    received: (n, h) =>
      `${n ? `مرحباً ${n}` : "مرحباً"} 👋\n\nشكراً لثقتك! تم استلام طلبك لبطاقة VIP المجانية لمدة ${h} ساعة بنجاح.\n\nفريقنا يتولى التفعيل شخصياً قريباً جداً وسيُعلمك هنا وعبر البريد الإلكتروني فور تفعيلها (يبدأ العد التنازلي عند التفعيل فقط).\n\nيمكنك مراسلتنا مباشرة في هذه المحادثة إذا كان لديك أي استفسار!`,
    activated: (n, e, h) =>
      `${n ? `مرحباً ${n}` : "مرحباً"} 👋\n\nبطاقة VIP المجانية لمدة ${h} ساعة نشطة الآن (حتى ${e})!\n\nيمكنك فتح أو تحديث ApazPlayer للاستمتاع بها فوراً. إذا كان لديك أي سؤال أو احتجت إلى مساعدة في إعداد جهازك أو أردت مشاركتنا رأيك، يمكنك الرد مباشرة هنا — فريقنا دائماً في خدمتك!`,
    extended: (n, e, h) =>
      `${n ? `مرحباً ${n}` : "مرحباً"} 👋\n\nتم تمديد بطاقة VIP الخاصة بك لمدة ${h} ساعة إضافية (نشطة حتى ${e})!\n\nلا تتردد في مراسلتنا مباشرة هنا إذا احتجت إلى أي مساعدة.`,
    followup: (n, h) =>
      `${n ? `مرحباً ${n}` : "مرحباً"} 👋\n\nانتهت بطاقة VIP المجانية لمدة ${h} ساعة للتو.\n\nكيف كانت تجربتك مع التطبيق؟ هل كل شيء يعمل بشكل جيد على جهازك؟\nإذا أعجبتك التجربة، يمكنك الآن المتابعة ببطاقة VIP لمدة 3 أو 6 أو 12 شهراً مباشرة من مساحتك الخاصة.\n\nرد علينا مباشرة هنا إذا كان لديك أي استفسار!`,
    nudge: (n, e, h) =>
      `${n ? `مرحباً ${n}` : "مرحباً"} 👋\n\nتذكير سريع: بطاقة VIP لمدة ${h} ساعة نشطة حالياً${e ? ` (حتى ${e})` : ""}، لكننا لاحظنا أنك لم تفتح ApazPlayer بعد منذ التفعيل!\n\nافتح أو حدّث التطبيق الآن للاستفادة منها. وإذا واجهت أي مشكلة أو احتجت لمساعدة، رد علينا مباشرة هنا!`,
    ending: (n, e, h) =>
      `${n ? `مرحباً ${n}` : "مرحباً"} 👋\n\nتنبيه لطيف: بطاقة VIP لمدة ${h} ساعة ستنتهي قريباً${e ? ` (${e})` : ""}.\n\nنأمل أن تكون مستمتعاً بالتجربة وأن كل شيء يعمل بسلاسة على جهازك! إذا رغبت في مواصلة التجربة معنا، يمكنك اختيار بطاقة VIP لمدة 3 أو 6 أو 12 شهراً مباشرة من مساحتك الخاصة.\n\nرد علينا هنا في أي وقت إذا كان لديك أي سؤال!`,
  },
  ja: {
    receivedSubject: (h) => `${h}時間VIPパス予約完了`,
    subject: (h) => `${h}時間VIPパス有効化`,
    followupSubject: "VIPパスはいかがでしたか？",
    nudgeSubject: (h) => `${h}時間VIPパスが有効です`,
    endingSubject: (h) => `${h}時間VIPパスはまもなく終了します`,
    received: (n, h) =>
      `${n ? `${n} 様` : "こんにちは"} 👋\n\nご利用ありがとうございます！${h}時間の無料VIPパスのご申請を受け付けました。\n\n担当チームが速やかに有効化を進め、完了次第こちらのメッセージおよびメールでお知らせいたします（カウントダウンは有効化後から開始されます）。\n\nご不明な点があれば、このままお気軽にご返信ください！`,
    activated: (n, e, h) =>
      `${n ? `${n} 様` : "こんにちは"} 👋\n\n${h}時間の無料VIPパスが有効になりました（${e}まで）！\n\nApazPlayerを開く（または更新する）だけで今すぐご利用いただけます。設定でお困りのことやご質問・ご感想がありましたら、このままお気軽にご返信ください！`,
    extended: (n, e, h) =>
      `${n ? `${n} 様` : "こんにちは"} 👋\n\nVIPパスを${h}時間延長しました（${e}まで有効）！\n\n何かお困りのことがあれば、いつでもこちらからご連絡ください。`,
    followup: (n, h) =>
      `${n ? `${n} 様` : "こんにちは"} 👋\n\n${h}時間の無料VIPパスが終了しました。\n\nご利用はいかがでしたか？端末での動作に問題はありませんでしたか？\n気に入っていただけましたら、メンバーエリアから3・6・12ヶ月のVIPパスで継続いただけます。ご質問があればお気軽にご返信ください！`,
    nudge: (n, e, h) =>
      `${n ? `${n} 様` : "こんにちは"} 👋\n\n${h}時間VIPパスは現在有効${e ? `（${e}まで）` : ""}ですが、有効化後にまだApazPlayerを起動されていないようです。\n\nぜひアプリを開く（または更新する）だけでお試しください！接続でお困りのことがあれば、このままお気軽にご返信ください。`,
    ending: (n, e, h) =>
      `${n ? `${n} 様` : "こんにちは"} 👋\n\nご利用中の${h}時間VIPパスがまもなく終了します${e ? `（${e}まで）` : ""}。\n\nお楽しみいただけていますでしょうか？引き続きご利用をご希望の場合は、メンバーエリアから3・6・12ヶ月のVIPパスをお選びいただけます。\n\nご質問があればいつでもお気軽にご返信ください！`,
  },
  zh: {
    receivedSubject: (h) => `${h}小时 VIP 通行证已预留`,
    subject: (h) => `${h}小时 VIP 通行证已激活`,
    followupSubject: "您的 VIP 通行证体验如何？",
    nudgeSubject: (h) => `您的 ${h} 小时 VIP 通行证已激活，快来体验吧`,
    endingSubject: (h) => `您的 ${h} 小时 VIP 通行证即将到期`,
    received: (n, h) =>
      `${n ? `${n}，您好` : "您好"} 👋\n\n感谢您的信任！您的 ${h} 小时免费 VIP 通行证申请已收到。\n\n我们的团队正在尽快亲自为您处理，激活后会立即在这里和通过邮件通知您（倒计时仅在激活后开始）。\n\n如有任何问题，欢迎随时直接在此回复我们！`,
    activated: (n, e, h) =>
      `${n ? `${n}，您好` : "您好"} 👋\n\n您的 ${h} 小时免费 VIP 通行证现已激活（有效期至 ${e}）！\n\n您现在可以打开或刷新 ApazPlayer 立即体验。如果有任何问题、需要协助配置设备，或想分享使用体验，欢迎直接在这里回复我们——我们的团队随时为您服务！`,
    extended: (n, e, h) =>
      `${n ? `${n}，您好` : "您好"} 👋\n\n您的 VIP 通行证已延长 ${h} 小时（有效期至 ${e}）！\n\n如需任何帮助，欢迎随时直接在这里联系我们。`,
    followup: (n, h) =>
      `${n ? `${n}，您好` : "您好"} 👋\n\n您的 ${h} 小时免费 VIP 通行证刚刚结束。\n\n请问您的使用体验如何？设备上是否一切正常？\n如果您满意本次体验，现在即可在会员专区选择 3、6 或 12 个月 VIP 通行证继续使用。如有任何问题，欢迎直接在这里回复我们！`,
    nudge: (n, e, h) =>
      `${n ? `${n}，您好` : "您好"} 👋\n\n温馨提醒：您的 ${h} 小时 VIP 通行证已激活${e ? `（有效期至 ${e}）` : ""}，但我们注意到您激活后还没有打开 ApazPlayer！\n\n别错过哦，只需打开或刷新应用即可立即使用。如遇到任何问题，欢迎直接在这里回复我们！`,
    ending: (n, e, h) =>
      `${n ? `${n}，您好` : "您好"} 👋\n\n贴心提醒：您的 ${h} 小时 VIP 通行证即将到期${e ? `（${e}）` : ""}。\n\n希望您体验愉快，设备一切运行顺畅！如果您想继续与我们同行，可随时在会员专区选择 3、6 或 12 个月 VIP 通行证。\n\n如有任何疑问或需要推荐方案，欢迎直接在这里回复我们！`,
  },
  ru: {
    receivedSubject: (h) => `VIP-пропуск на ${h} ч зарезервирован`,
    subject: (h) => `VIP-пропуск на ${h} ч активирован`,
    followupSubject: "Как прошёл ваш VIP-пропуск?",
    nudgeSubject: (h) => `Ваш VIP-пропуск на ${h} ч активен и ждёт вас`,
    endingSubject: (h) => `Ваш VIP-пропуск на ${h} ч скоро завершится`,
    received: (n, h) =>
      `${n ? `Здравствуйте, ${n}` : "Здравствуйте"} 👋\n\nСпасибо за доверие! Ваша заявка на бесплатный VIP-пропуск на ${h} часов принята.\n\nНаша команда уже занимается активацией и сообщит вам прямо здесь и по e-mail, как только всё будет готово (отсчёт начнётся только с момента активации).\n\nЕсли у вас есть вопросы, смело отвечайте прямо в этом чате!`,
    activated: (n, e, h) =>
      `${n ? `Здравствуйте, ${n}` : "Здравствуйте"} 👋\n\nВаш бесплатный VIP-пропуск на ${h} часов активирован (действует до ${e})!\n\nОткройте или обновите ApazPlayer, чтобы сразу начать пользоваться. Если у вас есть вопросы, нужна помощь с настройкой устройства или вы хотите поделиться впечатлениями — просто ответьте прямо здесь, наша команда всегда на связи!`,
    extended: (n, e, h) =>
      `${n ? `Здравствуйте, ${n}` : "Здравствуйте"} 👋\n\nВаш VIP-пропуск продлён на ${h} часов (действует до ${e})!\n\nПишите прямо здесь, если вам понадобится помощь.`,
    followup: (n, h) =>
      `${n ? `Здравствуйте, ${n}` : "Здравствуйте"} 👋\n\nВаш бесплатный VIP-пропуск на ${h} часов только что завершился.\n\nКак ваши впечатления от использования? Всё ли стабильно работает на вашем устройстве?\nЕсли вам понравилось, вы можете перейти на VIP-пропуск на 3, 6 или 12 месяцев прямо в личном кабинете. Напишите нам здесь, если есть вопросы!`,
    nudge: (n, e, h) =>
      `${n ? `Здравствуйте, ${n}` : "Здравствуйте"} 👋\n\nНебольшое напоминание: ваш VIP-пропуск на ${h} часов уже активен${e ? ` (до ${e})` : ""}, но мы заметили, что вы ещё не открывали ApazPlayer после активации!\n\nПросто откройте или обновите приложение, чтобы воспользоваться им. Если нужна помощь с подключением — напишите нам прямо здесь!`,
    ending: (n, e, h) =>
      `${n ? `Здравствуйте, ${n}` : "Здравствуйте"} 👋\n\nТёплое напоминание: ваш VIP-пропуск на ${h} часов скоро завершится${e ? ` (${e})` : ""}.\n\nНадеемся, вам всё нравится и на вашем устройстве всё работает отлично! Если хотите продолжить с нами, вы можете выбрать VIP-пропуск на 3, 6 или 12 месяцев прямо в личном кабинете.\n\nНапишите нам прямо здесь, если есть любые вопросы!`,
  },
  de: {
    receivedSubject: (h) => `VIP-Pass ${h} Std. reserviert`,
    subject: (h) => `VIP-Pass ${h} Std. aktiviert`,
    followupSubject: "Wie hat dir dein VIP-Pass gefallen?",
    nudgeSubject: (h) => `Dein ${h}-Std.-VIP-Pass ist aktiv und wartet auf dich`,
    endingSubject: (h) => `Dein ${h}-Std.-VIP-Pass läuft bald ab`,
    received: (n, h) =>
      `${n ? `Hallo ${n}` : "Hallo"} 👋\n\nVielen Dank für dein Vertrauen! Deine Anfrage für den kostenlosen ${h}-Stunden-VIP-Pass ist eingegangen.\n\nUnser Team kümmert sich sehr bald persönlich darum und benachrichtigt dich hier sowie per E-Mail, sobald er aktiv ist (der Countdown startet erst bei der Aktivierung).\n\nDu kannst uns jederzeit direkt in dieser Unterhaltung schreiben, wenn du Fragen hast!`,
    activated: (n, e, h) =>
      `${n ? `Hallo ${n}` : "Hallo"} 👋\n\nDein kostenloser ${h}-Stunden-VIP-Pass ist jetzt aktiv (bis ${e})!\n\nÖffne oder aktualisiere ApazPlayer, um sofort loszulegen. Wenn du Fragen hast, Hilfe bei der Einrichtung brauchst oder Feedback teilen möchtest, antworte uns einfach direkt hier — unser Team ist für dich da!`,
    extended: (n, e, h) =>
      `${n ? `Hallo ${n}` : "Hallo"} 👋\n\nDein VIP-Pass wurde um ${h} Stunden verlängert (aktiv bis ${e})!\n\nSchreib uns jederzeit direkt hier, wenn du etwas brauchst.`,
    followup: (n, h) =>
      `${n ? `Hallo ${n}` : "Hallo"} 👋\n\nDein kostenloser ${h}-Stunden-VIP-Pass ist soeben abgelaufen.\n\nWie war deine Erfahrung? Läuft alles einwandfrei auf deinem Gerät?\nWenn es dir gefallen hat, kannst du jetzt direkt in deinem Mitgliederbereich mit einem VIP-Pass (3, 6 oder 12 Monate) weitermachen.\n\nAntworte uns einfach direkt hier bei Fragen — wir melden uns schnell!`,
    nudge: (n, e, h) =>
      `${n ? `Hallo ${n}` : "Hallo"} 👋\n\nKurze Erinnerung: Dein ${h}-Stunden-VIP-Pass ist aktiv${e ? ` (bis ${e})` : ""}, aber wir haben bemerkt, dass du ApazPlayer seit der Aktivierung noch nicht geöffnet hast!\n\nWäre schade drum: Öffne oder aktualisiere einfach die App, um ihn zu nutzen. Falls du Hilfe brauchst, antworte uns direkt hier!`,
    ending: (n, e, h) =>
      `${n ? `Hallo ${n}` : "Hallo"} 👋\n\nKurzer freundlicher Hinweis: Dein ${h}-Stunden-VIP-Pass läuft bald ab${e ? ` (${e})` : ""}.\n\nWir hoffen, du genießt ihn sehr und alles läuft einwandfrei auf deinem Gerät! Wenn du weiter mit uns durchstarten möchtest, kannst du direkt in deinem Mitgliederbereich einen VIP-Pass (3, 6 oder 12 Monate) wählen.\n\nAntworte uns einfach hier, falls du Fragen hast oder Hilfe bei der Auswahl möchtest!`,
  },
  it: {
    receivedSubject: (h) => `Pass VIP ${h} h prenotato`,
    subject: (h) => `Pass VIP ${h} h attivato`,
    followupSubject: "Com'è andato il tuo Pass VIP?",
    nudgeSubject: (h) => `Il tuo Pass VIP da ${h} h è attivo e ti aspetta`,
    endingSubject: (h) => `Il tuo Pass VIP da ${h} h sta per scadere`,
    received: (n, h) =>
      `${n ? `Ciao ${n}` : "Ciao"} 👋\n\nGrazie per la fiducia! La tua richiesta per il Pass VIP gratuito da ${h} ore è stata registrata.\n\nIl nostro team se ne occuperà personalmente a breve e ti avviserà qui e via email appena sarà attivo (il conto alla rovescia parte solo all'attivazione).\n\nPuoi scriverci direttamente in questa conversazione per qualsiasi domanda!`,
    activated: (n, e, h) =>
      `${n ? `Ciao ${n}` : "Ciao"} 👋\n\nIl tuo Pass VIP gratuito da ${h} ore è ora attivo (fino al ${e})!\n\nApri o aggiorna ApazPlayer per iniziare subito. Se hai domande, bisogno di aiuto per configurare il dispositivo o vuoi lasciarci un feedback, rispondi direttamente qui — il nostro team è a tua disposizione!`,
    extended: (n, e, h) =>
      `${n ? `Ciao ${n}` : "Ciao"} 👋\n\nIl tuo Pass VIP è stato prolungato di ${h} ore (attivo fino al ${e})!\n\nScrivici direttamente qui se hai bisogno di qualsiasi cosa.`,
    followup: (n, h) =>
      `${n ? `Ciao ${n}` : "Ciao"} 👋\n\nIl tuo Pass VIP gratuito da ${h} ore è appena terminato.\n\nCom'è stata la tua esperienza? Funziona tutto bene sul tuo dispositivo?\nSe ti è piaciuto, puoi ora passare a un Pass VIP da 3, 6 o 12 mesi direttamente dalla tua area riservata.\n\nRispondici direttamente qui per qualsiasi domanda, ti risponderemo subito!`,
    nudge: (n, e, h) =>
      `${n ? `Ciao ${n}` : "Ciao"} 👋\n\nUn piccolo promemoria: il tuo Pass VIP da ${h} ore è attivo${e ? ` (fino al ${e})` : ""}, ma abbiamo notato che non hai ancora aperto ApazPlayer dopo l'attivazione!\n\nSarebbe un peccato perderlo: apri o aggiorna semplicemente l'app per approfittarne subito. Se hai bisogno di aiuto, rispondici direttamente qui!`,
    ending: (n, e, h) =>
      `${n ? `Ciao ${n}` : "Ciao"} 👋\n\nUn piccolo avviso per te: il tuo Pass VIP da ${h} ore sta per terminare${e ? ` (${e})` : ""}.\n\nSperiamo che ti stia trovando benissimo e che tutto funzioni perfettamente sul tuo dispositivo! Se vuoi continuare l'avventura con noi, puoi scegliere un Pass VIP da 3, 6 o 12 mesi direttamente dalla tua area riservata.\n\nRispondici qui per qualsiasi domanda o consiglio!`,
  },
  nl: {
    receivedSubject: (h) => `VIP-pas ${h} uur gereserveerd`,
    subject: (h) => `VIP-pas ${h} uur geactiveerd`,
    followupSubject: "Hoe beviel je VIP-pas?",
    nudgeSubject: (h) => `Je VIP-pas van ${h} uur is actief en wacht op je`,
    endingSubject: (h) => `Je VIP-pas van ${h} uur verloopt binnenkort`,
    received: (n, h) =>
      `${n ? `Hallo ${n}` : "Hallo"} 👋\n\nBedankt voor je vertrouwen! Je aanvraag voor de gratis VIP-pas van ${h} uur is ontvangen.\n\nOns team regelt het persoonlijk zeer binnenkort en laat het je hier en per e-mail weten zodra hij actief is (de teller start pas bij activering).\n\nJe kunt ons altijd rechtstreeks in dit gesprek schrijven als je vragen hebt!`,
    activated: (n, e, h) =>
      `${n ? `Hallo ${n}` : "Hallo"} 👋\n\nJe gratis VIP-pas van ${h} uur is nu actief (tot ${e})!\n\nOpen of vernieuw ApazPlayer om er meteen van te genieten. Heb je vragen, hulp nodig bij het instellen of wil je feedback delen? Antwoord direct hier — ons team helpt je graag!`,
    extended: (n, e, h) =>
      `${n ? `Hallo ${n}` : "Hallo"} 👋\n\nJe VIP-pas is verlengd met ${h} uur (actief tot ${e})!\n\nStuur ons gerust een berichtje hier als je iets nodig hebt.`,
    followup: (n, h) =>
      `${n ? `Hallo ${n}` : "Hallo"} 👋\n\nJe gratis VIP-pas van ${h} uur is zojuist afgelopen.\n\nHoe was je ervaring? Werkt alles naar wens op je apparaat?\nAls het je beviel, kun je nu direct doorgaan met een VIP-pas van 3, 6 of 12 maanden vanuit je VIP-omgeving.\n\nAntwoord direct hier als je vragen hebt — we reageren snel!`,
    nudge: (n, e, h) =>
      `${n ? `Hallo ${n}` : "Hallo"} 👋\n\nKorte herinnering: je VIP-pas van ${h} uur is actief${e ? ` (tot ${e})` : ""}, maar we zagen dat je ApazPlayer nog niet hebt geopend sinds de activering!\n\nZonde om te laten liggen: open of vernieuw gewoon de app om meteen te kijken. Hulp nodig? Antwoord direct hier!`,
    ending: (n, e, h) =>
      `${n ? `Hallo ${n}` : "Hallo"} 👋\n\nKort vriendelijk berichtje: je VIP-pas van ${h} uur loopt binnenkort af${e ? ` (${e})` : ""}.\n\nWe hopen dat je er echt van geniet en dat alles soepel werkt op je apparaat! Wil je het avontuur met ons voortzetten? Kies dan direct een VIP-pas van 3, 6 of 12 maanden in je VIP-omgeving.\n\nAntwoord direct hier als je vragen hebt!`,
  },
  pl: {
    receivedSubject: (h) => `VIP Pass ${h} godz. zarezerwowany`,
    subject: (h) => `VIP Pass ${h} godz. aktywowany`,
    followupSubject: "Jak oceniasz swój VIP Pass?",
    nudgeSubject: (h) => `Twój ${h}-godzinny VIP Pass jest aktywny i czeka na Ciebie`,
    endingSubject: (h) => `Twój ${h}-godzinny VIP Pass wkrótce wygasa`,
    received: (n, h) =>
      `${n ? `Cześć ${n}` : "Cześć"} 👋\n\nDziękujemy za zaufanie! Twoja prośba o darmowy ${h}-godzinny VIP Pass została przyjęta.\n\nNasz zespół aktywuje go osobiście bardzo szybko i poinformuje Cię tutaj oraz e-mailem (licznik startuje dopiero po aktywacji).\n\nJeśli masz pytania, napisz bezpośrednio w tej rozmowie!`,
    activated: (n, e, h) =>
      `${n ? `Cześć ${n}` : "Cześć"} 👋\n\nTwój darmowy ${h}-godzinny VIP Pass jest już aktywny (do ${e})!\n\nOtwórz lub odśwież ApazPlayer, aby od razu zacząć. W razie pytań odpowiedz tutaj — nasz zespół chętnie pomoże!`,
    extended: (n, e, h) =>
      `${n ? `Cześć ${n}` : "Cześć"} 👋\n\nTwój VIP Pass został przedłużony o ${h} godz. (aktywny do ${e})!\n\nNapisz tutaj, jeśli będziesz czegoś potrzebować.`,
    followup: (n, h) =>
      `${n ? `Cześć ${n}` : "Cześć"} 👋\n\nTwój darmowy ${h}-godzinny VIP Pass właśnie się zakończył.\n\nJak wrażenia? Czy wszystko działa dobrze na Twoim urządzeniu?\nJeśli Ci się spodobało, możesz przejść na VIP Pass 3, 6 lub 12 miesięcy w swojej Strefie VIP.\n\nOdpowiedz tutaj, jeśli masz jakiekolwiek pytania!`,
    nudge: (n, e, h) =>
      `${n ? `Cześć ${n}` : "Cześć"} 👋\n\nKrótkie przypomnienie: Twój ${h}-godzinny VIP Pass jest aktywny${e ? ` (do ${e})` : ""}, ale zauważyliśmy, że nie otworzyłeś jeszcze ApazPlayer od momentu aktywacji!\n\nOtwórz lub odśwież aplikację, aby z niego skorzystać. Potrzebujesz pomocy? Odpowiedz tutaj!`,
    ending: (n, e, h) =>
      `${n ? `Cześć ${n}` : "Cześć"} 👋\n\nTwój ${h}-godzinny VIP Pass wkrótce się kończy${e ? ` (${e})` : ""}.\n\nMamy nadzieję, że wszystko działa świetnie! Jeśli chcesz kontynuować, wybierz VIP Pass 3, 6 lub 12 miesięcy w swojej Strefie VIP.\n\nOdpowiedz tutaj w razie pytań!`,
  },
  tr: {
    receivedSubject: (h) => `${h} saatlik VIP Pass ayrıldı`,
    subject: (h) => `${h} saatlik VIP Pass etkinleştirildi`,
    followupSubject: "VIP Pass deneyiminiz nasıldı?",
    nudgeSubject: (h) => `${h} saatlik VIP Pass'ınız aktif ve sizi bekliyor`,
    endingSubject: (h) => `${h} saatlik VIP Pass'ınız yakında sona eriyor`,
    received: (n, h) =>
      `${n ? `Merhaba ${n}` : "Merhaba"} 👋\n\nGüveniniz için teşekkürler! Ücretsiz ${h} saatlik VIP Pass talebiniz alındı.\n\nEkibimiz en kısa sürede sizin için kişisel olarak etkinleştirecek ve hazır olduğunda buradan ve e-postayla bilgi verecektir (sayaç aktivasyonda başlar).\n\nSorunuz olursa doğrudan bu sohbetten yazabilirsiniz!`,
    activated: (n, e, h) =>
      `${n ? `Merhaba ${n}` : "Merhaba"} 👋\n\nÜcretsiz ${h} saatlik VIP Pass'ınız artık aktif (${e} tarihine kadar)!\n\nHemen başlamak için ApazPlayer'ı açın veya yenileyin. Sorunuz veya yardıma ihtiyacınız olursa buradan yanıtlayın!`,
    extended: (n, e, h) =>
      `${n ? `Merhaba ${n}` : "Merhaba"} 👋\n\nVIP Pass'ınız ${h} saat uzatıldı (${e} tarihine kadar aktif)!\n\nBir şeye ihtiyacınız olursa buradan yazabilirsiniz.`,
    followup: (n, h) =>
      `${n ? `Merhaba ${n}` : "Merhaba"} 👋\n\nÜcretsiz ${h} saatlik VIP Pass'ınız az önce sona erdi.\n\nDeneyiminiz nasıldı? Cihazınızda her şey sorunsuz çalıştı mı?\nMemnun kaldıysanız VIP alanınızdan 3, 6 veya 12 aylık VIP Pass'a geçebilirsiniz.\n\nSorularınız için doğrudan buradan yanıtlayın!`,
    nudge: (n, e, h) =>
      `${n ? `Merhaba ${n}` : "Merhaba"} 👋\n\nKısa hatırlatma: ${h} saatlik VIP Pass'ınız aktif${e ? ` (${e} tarihine kadar)` : ""}, ancak aktivasyondan sonra ApazPlayer'ı henüz açmadığınızı fark ettik!\n\nKaçırmayın: hemen denemek için uygulamayı açın veya yenileyin. Yardım gerekirse buradan yanıtlayın!`,
    ending: (n, e, h) =>
      `${n ? `Merhaba ${n}` : "Merhaba"} 👋\n\n${h} saatlik VIP Pass'ınız yakında sona eriyor${e ? ` (${e})` : ""}.\n\nCihazınızda her şeyin sorunsuz çalıştığını umuyoruz! Devam etmek isterseniz VIP alanınızdan 3, 6 veya 12 aylık bir VIP Pass seçebilirsiniz.\n\nSorularınız için buradan yanıtlayın!`,
  },
};

function mapTicketPlatform(platform?: string | null): string {
  const allowed = new Set(["windows", "macos", "android", "android_tv", "ps5", "tizen", "webos", "other"]);
  return platform && allowed.has(platform) ? platform : "other";
}

const COPY: Record<Kind, Record<MailLocale, Copy>> = {
  received: {
    fr: { subject: (h) => `🎁 Votre bonus Pass VIP ${h} h est réservé`, headline: "Votre bonus est réservé", badge: "Pass VIP offert", codeLabel: "Votre code d'accès VIP", cta: "Ouvrir mon espace VIP",
      text: (n, _e, h) => `Bonjour ${n},\n\nMerci pour votre confiance ! Votre Pass VIP de ${h} heures est bien réservé. Notre équipe l'active personnellement pour vous très vite, et vous prévient par e-mail dès que c'est fait. Le décompte démarre à l'activation.\n\nVous pouvez suivre l'état de votre bonus et nous écrire à tout moment depuis votre espace VIP.` },
    en: { subject: (h) => `🎁 Your ${h}h VIP Pass bonus is reserved`, headline: "Your bonus is reserved", badge: "Free VIP Pass", codeLabel: "Your VIP access code", cta: "Open my VIP area",
      text: (n, _e, h) => `Hello ${n},\n\nThank you for your trust! Your ${h}-hour VIP Pass is reserved. Our team activates it personally for you very soon and will email you as soon as it is done. The countdown starts at activation.\n\nYou can track your bonus and message us anytime from your VIP area.` },
    es: { subject: (h) => `🎁 Tu bonus de Pase VIP de ${h} h está reservado`, headline: "Tu bonus está reservado", badge: "Pase VIP gratis", codeLabel: "Tu código de acceso VIP", cta: "Abrir mi espacio VIP",
      text: (n, _e, h) => `Hola ${n},\n\n¡Gracias por tu confianza! Tu Pase VIP de ${h} horas está reservado. Nuestro equipo lo activa personalmente muy pronto y te avisará por correo. La cuenta atrás empieza al activarlo.\n\nPuedes seguir tu bonus y escribirnos cuando quieras desde tu espacio VIP.` },
    pt: { subject: (h) => `🎁 Seu bônus de Passe VIP de ${h} h está reservado`, headline: "Seu bônus está reservado", badge: "Passe VIP grátis", codeLabel: "Seu código de acesso VIP", cta: "Abrir meu espaço VIP",
      text: (n, _e, h) => `Olá ${n},\n\nObrigado pela confiança! Seu Passe VIP de ${h} horas está reservado. Nossa equipe o ativa pessoalmente em breve e avisa por e-mail. A contagem começa na ativação.\n\nVocê pode acompanhar seu bônus e nos escrever a qualquer momento no seu espaço VIP.` },
    ar: { subject: (h) => `🎁 تم حجز مكافأة بطاقة VIP لمدة ${h} ساعة`, headline: "تم حجز مكافأتك", badge: "بطاقة VIP مجانية", codeLabel: "رمز الدخول إلى VIP", cta: "فتح مساحة VIP الخاصة بي",
      text: (n, _e, h) => `مرحباً ${n}،\n\nشكراً لثقتك! تم حجز بطاقة VIP لمدة ${h} ساعة. سيقوم فريقنا بتفعيلها لك شخصياً قريباً وسنخبرك عبر البريد. يبدأ العد التنازلي عند التفعيل.\n\nيمكنك متابعة مكافأتك ومراسلتنا في أي وقت من مساحة VIP.` },
    ja: { subject: (h) => `🎁 ${h}時間VIPパスのボーナスを確保しました`, headline: "ボーナスを確保しました", badge: "VIPパス無料", codeLabel: "VIPアクセスコード", cta: "VIPエリアを開く",
      text: (n, _e, h) => `${n} 様\n\nご利用ありがとうございます！${h}時間のVIPパスを確保しました。担当チームが個別に有効化し、完了次第メールでお知らせします。カウントダウンは有効化時に開始します。\n\nご質問はVIPエリアからいつでもどうぞ。` },
    zh: { subject: (h) => `🎁 您的 ${h} 小时 VIP 通行证奖励已预留`, headline: "奖励已为您预留", badge: "免费 VIP 通行证", codeLabel: "您的 VIP 访问码", cta: "打开我的 VIP 专区",
      text: (n, _e, h) => `${n}，您好！\n\n感谢您的信任！您的 ${h} 小时 VIP 通行证已预留。我们的团队会尽快亲自为您激活，完成后将邮件通知您。倒计时从激活时开始。\n\n您可随时通过 VIP 专区查看进度并联系我们。` },
    ru: { subject: (h) => `🎁 Ваш бонус VIP-пропуск на ${h} ч зарезервирован`, headline: "Ваш бонус зарезервирован", badge: "VIP-пропуск в подарок", codeLabel: "Ваш VIP-код доступа", cta: "Открыть мой VIP-кабинет",
      text: (n, _e, h) => `Здравствуйте, ${n}!\n\nСпасибо за доверие! Ваш VIP-пропуск на ${h} часов зарезервирован. Наша команда лично активирует его в ближайшее время и сообщит по e-mail. Отсчёт начнётся с момента активации.\n\nВы можете следить за статусом и писать нам в любое время из VIP-кабинета.` },
    de: { subject: (h) => `🎁 Dein ${h}-Std.-VIP-Pass-Bonus ist reserviert`, headline: "Dein Bonus ist reserviert", badge: "Kostenloser VIP-Pass", codeLabel: "Dein VIP-Zugangscode", cta: "Meinen VIP-Bereich öffnen",
      text: (n, _e, h) => `Hallo ${n},\n\nvielen Dank für dein Vertrauen! Dein ${h}-Stunden-VIP-Pass ist reserviert. Unser Team aktiviert ihn sehr bald persönlich für dich und benachrichtigt dich per E-Mail. Der Countdown startet erst bei der Aktivierung.\n\nDu kannst den Status jederzeit in deinem VIP-Bereich verfolgen und uns schreiben.` },
    it: { subject: (h) => `🎁 Il tuo bonus Pass VIP da ${h} h è prenotato`, headline: "Il tuo bonus è prenotato", badge: "Pass VIP gratuito", codeLabel: "Il tuo codice di accesso VIP", cta: "Apri la mia area VIP",
      text: (n, _e, h) => `Ciao ${n},\n\ngrazie per la fiducia! Il tuo Pass VIP da ${h} ore è prenotato. Il nostro team lo attiverà personalmente a breve e ti avviserà via email. Il conto alla rovescia parte dall'attivazione.\n\nPuoi seguire lo stato del tuo bonus e scriverci in qualsiasi momento dalla tua area VIP.` },
    nl: { subject: (h) => `🎁 Je ${h}-uurs VIP-pas-bonus is gereserveerd`, headline: "Je bonus is gereserveerd", badge: "Gratis VIP-pas", codeLabel: "Je VIP-toegangscode", cta: "Open mijn VIP-omgeving",
      text: (n, _e, h) => `Hallo ${n},\n\nbedankt voor je vertrouwen! Je VIP-pas van ${h} uur is gereserveerd. Ons team activeert hem zeer binnenkort persoonlijk voor je en mailt je zodra het klaar is. De teller start bij activering.\n\nJe kunt de status volgen en ons altijd een bericht sturen vanuit je VIP-omgeving.` },
    pl: { subject: (h) => `🎁 Twój bonus VIP Pass ${h} godz. jest zarezerwowany`, headline: "Twój bonus jest zarezerwowany", badge: "Darmowy VIP Pass", codeLabel: "Twój kod dostępu VIP", cta: "Otwórz moją strefę VIP",
      text: (n, _e, h) => `Cześć ${n},\n\ndziękujemy za zaufanie! Twój ${h}-godzinny VIP Pass został zarezerwowany. Nasz zespół aktywuje go osobiście wkrótce i powiadomi Cię e-mailem. Odliczanie zaczyna się po aktywacji.\n\nMożesz śledzić status i pisać do nas w każdej chwili w swojej strefie VIP.` },
    tr: { subject: (h) => `🎁 ${h} saatlik VIP Pass bonusunuz ayrıldı`, headline: "Bonusunuz ayrıldı", badge: "Ücretsiz VIP Pass", codeLabel: "VIP erişim kodunuz", cta: "VIP alanımı aç",
      text: (n, _e, h) => `Merhaba ${n},\n\ngüveniniz için teşekkürler! ${h} saatlik VIP Pass'ınız ayrıldı. Ekibimiz çok yakında kişisel olarak etkinleştirecek ve hazır olduğunda e-posta gönderecektir. Sayaç aktivasyonda başlar.\n\nDurumu takip edebilir ve VIP alanınızdan bize istediğiniz zaman yazabilirsiniz.` },
  },
  activated: {
    fr: { subject: (h) => `✨ Votre Pass VIP ${h} h est activé !`, headline: "Votre Pass VIP est activé", badge: "Actif maintenant", codeLabel: "Votre code d'accès VIP", cta: "Accéder à mon espace VIP",
      text: (n, e, h) => `Bonjour ${n},\n\nBonne nouvelle : votre Pass VIP est maintenant actif pendant ${h} heures (jusqu'au ${e}).\n\nOuvrez ApazPlayer (ou actualisez l'application) pour profiter de votre accès, et utilisez le bouton ci-dessous pour accéder directement à votre espace VIP.\n\nN'hésitez pas à nous envoyer un message directement depuis votre espace VIP pour nous faire votre retour ou si vous avez besoin d'aide !` },
    en: { subject: (h) => `✨ Your ${h}h VIP Pass is now active!`, headline: "Your VIP Pass is active", badge: "Active now", codeLabel: "Your VIP access code", cta: "Open my VIP area",
      text: (n, e, h) => `Hello ${n},\n\nGreat news: your VIP Pass is now active for ${h} hours (until ${e}).\n\nOpen ApazPlayer (or refresh the app) to enjoy your access, and use the button below to jump straight into your VIP area.\n\nFeel free to send us a message directly from your VIP area to share your feedback or ask for any help!` },
    es: { subject: (h) => `✨ ¡Tu Pase VIP de ${h} h ya está activo!`, headline: "Tu Pase VIP está activo", badge: "Activo ahora", codeLabel: "Tu código de acceso VIP", cta: "Acceder a mi espacio VIP",
      text: (n, e, h) => `Hola ${n},\n\n¡Buenas noticias! Tu Pase VIP ya está activo durante ${h} horas (hasta el ${e}).\n\nAbre ApazPlayer (o actualiza la app) para disfrutarlo y usa el botón de abajo para entrar directamente en tu espacio VIP.\n\n¡Escríbenos directamente desde tu espacio VIP para contarnos qué te parece o si necesitas ayuda!` },
    pt: { subject: (h) => `✨ Seu Passe VIP de ${h} h está ativo!`, headline: "Seu Passe VIP está ativo", badge: "Ativo agora", codeLabel: "Seu código de acesso VIP", cta: "Acessar meu espaço VIP",
      text: (n, e, h) => `Olá ${n},\n\nÓtima notícia: seu Passe VIP está ativo por ${h} horas (até ${e}).\n\nAbra o ApazPlayer (ou atualize o app) e use o botão abaixo para acessar diretamente seu espaço VIP.\n\nEnvie uma mensagem diretamente pelo seu espaço VIP para nos dar seu feedback ou pedir ajuda!` },
    ar: { subject: (h) => `✨ تم تفعيل بطاقة VIP لمدة ${h} ساعة!`, headline: "تم تفعيل بطاقة VIP", badge: "نشطة الآن", codeLabel: "رمز الدخول إلى VIP", cta: "الدخول إلى مساحة VIP",
      text: (n, e, h) => `مرحباً ${n}،\n\nخبر سار: بطاقة VIP نشطة الآن لمدة ${h} ساعة (حتى ${e}).\n\nافتح ApazPlayer (أو حدّث التطبيق) واستخدم الزر أدناه للدخول مباشرة إلى مساحة VIP الخاصة بك.\n\nلا تتردد في مراسلتنا مباشرة من مساحة VIP لمشاركتنا رأيك أو لطلب أي مساعدة!` },
    ja: { subject: (h) => `✨ ${h}時間VIPパスが有効になりました！`, headline: "VIPパスが有効になりました", badge: "有効中", codeLabel: "VIPアクセスコード", cta: "VIPエリアを開く",
      text: (n, e, h) => `${n} 様\n\nVIPパスが${h}時間（${e}まで）有効になりました。\n\nApazPlayerを開く（または更新する）だけでご利用いただけます。下のボタンからVIPエリアに直接アクセスできます。\n\nご感想やご質問があれば、VIPエリアから直接メッセージをお送りください！` },
    zh: { subject: (h) => `✨ 您的 ${h} 小时 VIP 通行证已激活！`, headline: "VIP 通行证已激活", badge: "已生效", codeLabel: "您的 VIP 访问码", cta: "进入我的 VIP 专区",
      text: (n, e, h) => `${n}，您好！\n\n好消息：您的 VIP 通行证已激活 ${h} 小时（至 ${e}）。\n\n请打开或刷新 ApazPlayer 即可体验，点击下方按钮可直接进入您的 VIP 专区。\n\n欢迎随时在 VIP 专区直接给我们发消息反馈体验或寻求帮助！` },
    ru: { subject: (h) => `✨ Ваш VIP-пропуск на ${h} ч активирован!`, headline: "VIP-пропуск активирован", badge: "Активен сейчас", codeLabel: "Ваш VIP-код доступа", cta: "Открыть мой VIP-кабинет",
      text: (n, e, h) => `Здравствуйте, ${n}!\n\nОтличная новость: ваш VIP-пропуск активен на ${h} часов (до ${e}).\n\nОткройте или обновите ApazPlayer и нажмите кнопку ниже, чтобы сразу перейти в свой VIP-кабинет.\n\nНапишите нам прямо из VIP-кабинета, чтобы поделиться впечатлениями или задать вопрос!` },
    de: { subject: (h) => `✨ Dein ${h}-Std.-VIP-Pass ist jetzt aktiv!`, headline: "Dein VIP-Pass ist aktiviert", badge: "Jetzt aktiv", codeLabel: "Dein VIP-Zugangscode", cta: "Meinen VIP-Bereich öffnen",
      text: (n, e, h) => `Hallo ${n},\n\ngute Nachrichten: Dein VIP-Pass ist jetzt für ${h} Stunden aktiv (bis ${e}).\n\nÖffne ApazPlayer (oder aktualisiere die App) und nutze den Button unten, um direkt in deinen VIP-Bereich zu gelangen.\n\nSchreib uns gerne direkt aus deinem VIP-Bereich für Feedback oder Hilfe!` },
    it: { subject: (h) => `✨ Il tuo Pass VIP da ${h} h è ora attivo!`, headline: "Il tuo Pass VIP è attivo", badge: "Attivo ora", codeLabel: "Il tuo codice di accesso VIP", cta: "Apri la mia area VIP",
      text: (n, e, h) => `Ciao ${n},\n\nottime notizie: il tuo Pass VIP è ora attivo per ${h} ore (fino al ${e}).\n\nApri ApazPlayer (o aggiorna l'app) e usa il pulsante qui sotto per entrare subito nella tua area VIP.\n\nScrivici direttamente dalla tua area VIP per darci un feedback o chiedere aiuto!` },
    nl: { subject: (h) => `✨ Je ${h}-uurs VIP-pas is nu actief!`, headline: "Je VIP-pas is geactiveerd", badge: "Nu actief", codeLabel: "Je VIP-toegangscode", cta: "Open mijn VIP-omgeving",
      text: (n, e, h) => `Hallo ${n},\n\ngoed nieuws: je VIP-pas is nu ${h} uur actief (tot ${e}).\n\nOpen ApazPlayer (of vernieuw de app) en gebruik de knop hieronder om direct naar je VIP-omgeving te gaan.\n\nStuur ons gerust een berichtje vanuit je VIP-omgeving voor feedback of hulp!` },
    pl: { subject: (h) => `✨ Twój ${h}-godzinny VIP Pass jest już aktywny!`, headline: "Twój VIP Pass jest aktywny", badge: "Aktywny teraz", codeLabel: "Twój kod dostępu VIP", cta: "Otwórz moją strefę VIP",
      text: (n, e, h) => `Cześć ${n},\n\nświetna wiadomość: Twój VIP Pass jest aktywny przez ${h} godz. (do ${e}).\n\nOtwórz lub odśwież ApazPlayer i kliknij przycisk poniżej, aby przejść bezpośrednio do swojej strefy VIP.\n\nNapisz do nas ze strefy VIP, jeśli chcesz podzielić się opinią lub potrzebujesz pomocy!` },
    tr: { subject: (h) => `✨ ${h} saatlik VIP Pass'ınız artık aktif!`, headline: "VIP Pass'ınız etkinleştirildi", badge: "Şimdi aktif", codeLabel: "VIP erişim kodunuz", cta: "VIP alanımı aç",
      text: (n, e, h) => `Merhaba ${n},\n\nharika haber: VIP Pass'ınız ${h} saat boyunca aktif (${e} tarihine kadar).\n\nApazPlayer'ı açın veya yenileyin ve aşağıdaki düğmeyle doğrudan VIP alanınıza gidin.\n\nGeri bildiriminiz veya yardım için VIP alanınızdan bize yazabilirsiniz!` },
  },
  ending: {
    fr: { subject: () => "⏳ Il vous reste quelques heures de Pass VIP", headline: "Dernières heures de votre Pass VIP", badge: "Bientôt terminé", codeLabel: "Votre code d'accès VIP", cta: "Ouvrir mon espace VIP",
      text: (n, e) => `Bonjour ${n},\n\nVotre Pass VIP offert se termine le ${e}. Profitez-en pour faire régler tout ce qui vous manque. Si vous souhaitez prolonger l'accompagnement, nos Pass VIP 3, 6 ou 12 mois sont disponibles depuis votre espace VIP.` },
    en: { subject: () => "⏳ A few hours of VIP Pass left", headline: "Last hours of your VIP Pass", badge: "Ending soon", codeLabel: "Your VIP access code", cta: "Open my VIP area",
      text: (n, e) => `Hello ${n},\n\nYour free VIP Pass ends on ${e}. Use the time to get everything set up. To keep the assistance going, our 3, 6 or 12-month VIP Passes are available from your VIP area.` },
    es: { subject: () => "⏳ Quedan pocas horas de tu Pase VIP", headline: "Últimas horas de tu Pase VIP", badge: "Termina pronto", codeLabel: "Tu código de acceso VIP", cta: "Abrir mi espacio VIP",
      text: (n, e) => `Hola ${n},\n\nTu Pase VIP gratuito termina el ${e}. Aprovecha para dejarlo todo listo. Para continuar con la asistencia, tienes Pases VIP de 3, 6 o 12 meses en tu espacio VIP.` },
    pt: { subject: () => "⏳ Restam poucas horas do seu Passe VIP", headline: "Últimas horas do seu Passe VIP", badge: "Termina em breve", codeLabel: "Seu código de acesso VIP", cta: "Abrir meu espaço VIP",
      text: (n, e) => `Olá ${n},\n\nSeu Passe VIP gratuito termina em ${e}. Aproveite para deixar tudo configurado. Para continuar com a assistência, há Passes VIP de 3, 6 ou 12 meses no seu espaço VIP.` },
    ar: { subject: () => "⏳ تبقّت ساعات قليلة على بطاقة VIP", headline: "الساعات الأخيرة لبطاقة VIP", badge: "تنتهي قريباً", codeLabel: "رمز الدخول إلى VIP", cta: "فتح مساحة VIP",
      text: (n, e) => `مرحباً ${n}،\n\nتنتهي بطاقة VIP المجانية في ${e}. استفد من الوقت لإنهاء كل الإعدادات. للاستمرار في المساعدة تتوفر بطاقات VIP لمدة 3 أو 6 أو 12 شهراً في مساحة VIP.` },
    ja: { subject: () => "⏳ VIPパスの残り時間はあとわずかです", headline: "VIPパス最後の数時間", badge: "まもなく終了", codeLabel: "VIPアクセスコード", cta: "VIPエリアを開く",
      text: (n, e) => `${n} 様\n\n無料VIPパスは${e}に終了します。設定をこの機会に済ませてください。サポートを継続されたい場合は、VIPエリアで3・6・12ヶ月のVIPパスをご利用いただけます。` },
    zh: { subject: () => "⏳ 您的 VIP 通行证仅剩数小时", headline: "VIP 通行证最后几小时", badge: "即将结束", codeLabel: "您的 VIP 访问码", cta: "打开 VIP 专区",
      text: (n, e) => `${n}，您好！\n\n您的免费 VIP 通行证将于 ${e} 结束。请抓紧时间完成所有设置。如需继续协助，可在 VIP 专区购买 3、6 或 12 个月的 VIP 通行证。` },
    ru: { subject: () => "⏳ До конца VIP-пропуска осталось несколько часов", headline: "Последние часы VIP-пропуска", badge: "Скоро завершится", codeLabel: "Ваш VIP-код доступа", cta: "Открыть VIP-кабинет",
      text: (n, e) => `Здравствуйте, ${n}!\n\nВаш бесплатный VIP-пропуск заканчивается ${e}. Успейте всё настроить. Чтобы продолжить сопровождение, в VIP-кабинете доступны VIP-пропуска на 3, 6 или 12 месяцев.` },
    de: { subject: () => "⏳ Nur noch wenige Stunden für deinen VIP-Pass", headline: "Letzte Stunden deines VIP-Passes", badge: "Endet bald", codeLabel: "Dein VIP-Zugangscode", cta: "VIP-Bereich öffnen",
      text: (n, e) => `Hallo ${n},\n\ndein kostenloser VIP-Pass endet am ${e}. Nutze die Zeit, um alles einzurichten. Für weitere Begleitung sind unsere 3-, 6- oder 12-Monats-VIP-Pässe in deinem VIP-Bereich verfügbar.` },
    it: { subject: () => "⏳ Poche ore rimaste per il tuo Pass VIP", headline: "Ultime ore del tuo Pass VIP", badge: "In scadenza", codeLabel: "Il tuo codice di accesso VIP", cta: "Apri area VIP",
      text: (n, e) => `Ciao ${n},\n\nil tuo Pass VIP gratuito scade il ${e}. Approfittane per completare la configurazione. Per proseguire, i nostri Pass VIP da 3, 6 o 12 mesi sono disponibili nella tua area VIP.` },
    nl: { subject: () => "⏳ Nog maar enkele uren voor je VIP-pas", headline: "Laatste uren van je VIP-pas", badge: "Loopt bijna af", codeLabel: "Je VIP-toegangscode", cta: "Open VIP-omgeving",
      text: (n, e) => `Hallo ${n},\n\nje gratis VIP-pas eindigt op ${e}. Gebruik de tijd om alles in te stellen. Om verder te gaan zijn onze VIP-passen van 3, 6 of 12 maanden beschikbaar in je VIP-omgeving.` },
    pl: { subject: () => "⏳ Zostało już tylko kilka godzin VIP Pass", headline: "Ostatnie godziny Twojego VIP Pass", badge: "Wkrótce wygasa", codeLabel: "Twój kod dostępu VIP", cta: "Otwórz strefę VIP",
      text: (n, e) => `Cześć ${n},\n\nTwój darmowy VIP Pass kończy się ${e}. Wykorzystaj ten czas, aby wszystko skonfigurować. Aby kontynuować, nasze pakiety VIP Pass 3, 6 lub 12 miesięcy są dostępne w strefie VIP.` },
    tr: { subject: () => "⏳ VIP Pass'ınızın bitmesine birkaç saat kaldı", headline: "VIP Pass'ınızın son saatleri", badge: "Yakında sona eriyor", codeLabel: "VIP erişim kodunuz", cta: "VIP alanını aç",
      text: (n, e) => `Merhaba ${n},\n\nücretsiz VIP Pass'ınız ${e} tarihinde sona eriyor. Tüm ayarlarınızı tamamlamak için bu süreyi değerlendirin. Devam etmek için 3, 6 veya 12 aylık VIP Pass seçeneklerimiz VIP alanınızda mevcut.` },
  },
  followup: {
    fr: { subject: (h) => `💬 Comment s'est passé votre Pass VIP ${h} h ?`, headline: "Votre retour compte pour nous", badge: "Bilan 24 h", codeLabel: "Votre code d'accès VIP", cta: "Voir les Pass VIP",
      text: (n, _e, h) => `Bonjour ${n},\n\nVotre Pass VIP offert de ${h} heures vient de se terminer.\n\nNous espérons qu'il vous a plu ! Comment s'est passée votre utilisation sur votre appareil ?\nSi l'expérience vous a convaincu, vous pouvez dès maintenant passer sur un Pass VIP (3, 6 ou 12 mois) depuis votre espace VIP.\n\nVous pouvez aussi nous répondre directement par e-mail ou depuis votre espace VIP si vous avez la moindre question.` },
    en: { subject: (h) => `💬 How was your ${h}h VIP Pass?`, headline: "Your feedback matters", badge: "24h check-in", codeLabel: "Your VIP access code", cta: "See VIP Passes",
      text: (n, _e, h) => `Hello ${n},\n\nYour free ${h}-hour VIP Pass has just ended.\n\nWe hope you enjoyed it! How has everything been working on your device?\nIf you enjoyed the experience, you can now continue with a 3, 6 or 12-month VIP Pass right from your VIP area.\n\nYou can also reply directly to this email or message us from your VIP area if you have any questions.` },
    es: { subject: (h) => `💬 ¿Qué tal tu Pase VIP de ${h} h?`, headline: "Tu opinión nos importa", badge: "Seguimiento 24 h", codeLabel: "Tu código de acceso VIP", cta: "Ver Pases VIP",
      text: (n, _e, h) => `Hola ${n},\n\nTu Pase VIP gratuito de ${h} horas acaba de terminar.\n\n¿Cómo ha sido tu experiencia en tu dispositivo?\nSi te ha gustado, ya puedes continuar con un Pase VIP de 3, 6 o 12 meses desde tu espacio VIP.\n\nTambién puedes responder directamente a este correo o escribirnos desde tu espacio VIP.` },
    pt: { subject: (h) => `💬 Como foi seu Passe VIP de ${h} h?`, headline: "Sua opinião é importante", badge: "Retorno 24 h", codeLabel: "Seu código de acesso VIP", cta: "Ver Passes VIP",
      text: (n, _e, h) => `Olá ${n},\n\nSeu Passe VIP gratuito de ${h} horas acabou de terminar.\n\nComo foi sua experiência no seu dispositivo?\nSe você gostou, já pode continuar com um Passe VIP de 3, 6 ou 12 meses pelo seu espaço VIP.\n\nVocê também pode responder diretamente a este e-mail ou falar conosco pelo seu espaço VIP.` },
    ar: { subject: (h) => `💬 كيف كانت تجربتك مع بطاقة VIP لمدة ${h} ساعة؟`, headline: "رأيك يهمّنا", badge: "متابعة 24 ساعة", codeLabel: "رمز الدخول إلى VIP", cta: "عرض بطاقات VIP",
      text: (n, _e, h) => `مرحباً ${n}،\n\nانتهت بطاقة VIP المجانية لمدة ${h} ساعة للتو.\n\nكيف كانت تجربتك على جهازك؟ إذا أعجبتك التجربة، يمكنك الآن المتابعة ببطاقة VIP لمدة 3 أو 6 أو 12 شهراً من مساحة VIP الخاصة بك.\n\nيمكنك أيضاً الرد مباشرة على هذا البريد أو من مساحة VIP.` },
    ja: { subject: (h) => `💬 ${h}時間VIPパスはいかがでしたか？`, headline: "ご感想をお聞かせください", badge: "24時間フォロー", codeLabel: "VIPアクセスコード", cta: "VIPパスを見る",
      text: (n, _e, h) => `${n} 様\n\n${h}時間の無料VIPパスが終了しました。\n\nご利用はいかがでしたか？気に入っていただけましたら、VIPエリアから3・6・12ヶ月のVIPパスで継続いただけます。ご質問があればこのメールまたはVIPエリアからお気軽にご返信ください。` },
    zh: { subject: (h) => `💬 您的 ${h} 小时 VIP 通行证体验如何？`, headline: "欢迎分享您的体验", badge: "24小时回访", codeLabel: "您的 VIP 访问码", cta: "查看 VIP 通行证",
      text: (n, _e, h) => `${n}，您好！\n\n您的 ${h} 小时免费 VIP 通行证刚刚结束。\n\n请问您的设备使用体验如何？如果您满意本次体验，现在即可在 VIP 专区开通 3、6 或 12 个月 VIP 通行证。如有疑问，欢迎直接回复本邮件或在 VIP 专区联系我们。` },
    ru: { subject: (h) => `💬 Как прошёл ваш VIP-пропуск на ${h} ч?`, headline: "Нам важно ваше мнение", badge: "Отзыв 24 ч", codeLabel: "Ваш VIP-код доступа", cta: "Смотреть VIP-пропуска",
      text: (n, _e, h) => `Здравствуйте, ${n}!\n\nВаш бесплатный VIP-пропуск на ${h} часов только что завершился.\n\nКак ваши впечатления от использования? Если вам понравилось, вы можете перейти на VIP-пропуск на 3, 6 или 12 месяцев в VIP-кабинете — или ответить на это письмо, если есть вопросы.` },
    de: { subject: (h) => `💬 Wie war dein ${h}-Std.-VIP-Pass?`, headline: "Dein Feedback zählt", badge: "24-Std.-Rückblick", codeLabel: "Dein VIP-Zugangscode", cta: "VIP-Pässe ansehen",
      text: (n, _e, h) => `Hallo ${n},\n\ndein kostenloser ${h}-Stunden-VIP-Pass ist soeben abgelaufen.\n\nWie hat es dir auf deinem Gerät gefallen? Wenn du zufrieden warst, kannst du jetzt direkt in deinem VIP-Bereich mit einem VIP-Pass (3, 6 oder 12 Monate) weitermachen — oder uns einfach auf diese E-Mail antworten.` },
    it: { subject: (h) => `💬 Com'è andato il tuo Pass VIP da ${h} h?`, headline: "La tua opinione conta", badge: "Riepilogo 24 h", codeLabel: "Il tuo codice di accesso VIP", cta: "Vedi Pass VIP",
      text: (n, _e, h) => `Ciao ${n},\n\nil tuo Pass VIP gratuito da ${h} ore è appena terminato.\n\nCom'è stata la tua esperienza sul tuo dispositivo? Se ti è piaciuto, puoi ora continuare con un Pass VIP da 3, 6 o 12 mesi dalla tua area VIP, oppure risponderci a questa email per qualsiasi domanda.` },
    nl: { subject: (h) => `💬 Hoe was je ${h}-uurs VIP-pas?`, headline: "Jouw feedback telt", badge: "24-uurs check-in", codeLabel: "Je VIP-toegangscode", cta: "Bekijk VIP-passen",
      text: (n, _e, h) => `Hallo ${n},\n\nje gratis VIP-pas van ${h} uur is zojuist afgelopen.\n\nHoe beviel het gebruik op je apparaat? Als het je beviel, kun je nu doorgaan met een VIP-pas van 3, 6 of 12 maanden via je VIP-omgeving — of deze e-mail beantwoorden als je vragen hebt.` },
    pl: { subject: (h) => `💬 Jak oceniasz swój ${h}-godzinny VIP Pass?`, headline: "Twoja opinia jest dla nas ważna", badge: "Podsumowanie 24 godz.", codeLabel: "Twój kod dostępu VIP", cta: "Zobacz VIP Pass",
      text: (n, _e, h) => `Cześć ${n},\n\nTwój darmowy ${h}-godzinny VIP Pass właśnie się zakończył.\n\nJak oceniasz działanie na swoim urządzeniu? Jeśli Ci się podobało, możesz kontynuować z pakietem VIP Pass 3, 6 lub 12 miesięcy w swojej strefie VIP lub odpowiedzieć na tę wiadomość.` },
    tr: { subject: (h) => `💬 ${h} saatlik VIP Pass deneyiminiz nasıldı?`, headline: "Görüşünüz bizim için önemli", badge: "24 saat kontrolü", codeLabel: "VIP erişim kodunuz", cta: "VIP Pass'ları gör",
      text: (n, _e, h) => `Merhaba ${n},\n\nücretsiz ${h} saatlik VIP Pass'ınız az önce sona erdi.\n\nCihazınızdaki kullanım deneyiminiz nasıldı? Beğendiyseniz VIP alanınızdan 3, 6 veya 12 aylık VIP Pass ile devam edebilir veya sorularınız için bu e-postayı yanıtlayabilirsiniz.` },
  },
  nudge: {
    fr: { subject: (h) => `👋 Votre Pass VIP ${h} h est actif et vous attend !`, headline: "Votre Pass VIP est prêt", badge: "Rappel Pass VIP", codeLabel: "Votre code d'accès VIP", cta: "Ouvrir mon espace VIP",
      text: (n, e, h) => `Bonjour ${n || ""},\n\nUn petit rappel : votre Pass VIP de ${h} heures est bien actif${e ? ` (jusqu'au ${e})` : ""}, mais nous avons remarqué que vous ne vous êtes pas encore connecté(e) sur ApazPlayer depuis l'activation.\n\nCe serait dommage de le laisser passer ! Ouvrez ou actualisez simplement l'application pour en profiter dès maintenant. Si vous rencontrez le moindre souci ou avez besoin d'aide, répondez directement à cet e-mail ou depuis votre espace VIP.` },
    en: { subject: (h) => `👋 Your ${h}h VIP Pass is active and waiting for you!`, headline: "Your VIP Pass is ready", badge: "VIP Pass Reminder", codeLabel: "Your VIP access code", cta: "Open my VIP area",
      text: (n, e, h) => `Hello ${n || ""},\n\nJust a quick reminder: your ${h}-hour VIP Pass is active${e ? ` (until ${e})` : ""}, and we noticed you haven't opened ApazPlayer yet since activation.\n\nDon't let it go to waste! Simply open or refresh the app to enjoy it right away. If you run into any issue or need help getting set up, just reply to this email or message us from your VIP area.` },
    es: { subject: (h) => `👋 ¡Tu Pase VIP de ${h} h está activo y te espera!`, headline: "Tu Pase VIP está listo", badge: "Recordatorio VIP", codeLabel: "Tu código de acceso VIP", cta: "Abrir mi espacio VIP",
      text: (n, e, h) => `Hola ${n || ""},\n\nUn recordatorio rápido: tu Pase VIP de ${h} horas ya está activo${e ? ` (hasta el ${e})` : ""}, pero hemos notado que todavía no te has conectado a ApazPlayer desde la activación.\n\n¡Sería una pena perdérselo! Abre o actualiza la aplicación para disfrutarlo ahora mismo. Si necesitas ayuda, responde directamente a este correo o escríbenos desde tu espacio VIP.` },
    pt: { subject: (h) => `👋 Seu Passe VIP de ${h} h está ativo e esperando por você!`, headline: "Seu Passe VIP está pronto", badge: "Lembrete VIP", codeLabel: "Seu código de acesso VIP", cta: "Abrir meu espaço VIP",
      text: (n, e, h) => `Olá ${n || ""},\n\nUm lembrete rápido: seu Passe VIP de ${h} horas está ativo${e ? ` (até ${e})` : ""}, mas notamos que você ainda não abriu o ApazPlayer desde a ativação.\n\nNão deixe passar! Basta abrir ou atualizar o app para aproveitar agora. Se precisar de ajuda, responda a este e-mail ou fale conosco no seu espaço VIP.` },
    ar: { subject: (h) => `👋 بطاقة VIP لمدة ${h} ساعة نشطة وبانتظارك!`, headline: "بطاقة VIP جاهزة للاستخدام", badge: "تذكير VIP", codeLabel: "رمز الدخول إلى VIP", cta: "فتح مساحة VIP",
      text: (n, e, h) => `مرحباً ${n || ""}،\n\nتذكير سريع: بطاقة VIP لمدة ${h} ساعة نشطة الآن${e ? ` (حتى ${e})` : ""}، لكننا لاحظنا أنك لم تفتح ApazPlayer بعد منذ التفعيل.\n\nافتح التطبيق أو حدّثه الآن للاستفادة منها. وإذا احتجت إلى أي مساعدة، رد مباشرة على هذا البريد أو راسلنا من مساحة VIP.` },
    ja: { subject: (h) => `👋 ${h}時間VIPパスが有効です — お見逃しなく！`, headline: "VIPパスのご利用準備が整っています", badge: "VIPパスお知らせ", codeLabel: "VIPアクセスコード", cta: "VIPエリアを開く",
      text: (n, e, h) => `${n ? `${n} 様` : "こんにちは"}\n\n${h}時間VIPパスは現在有効${e ? `（${e}まで）` : ""}ですが、有効化後にまだApazPlayerへ接続されていないようです。\n\nぜひアプリを開く（または更新する）だけでお試しください。お困りの点がございましたら、このメールまたはVIPエリアからお気軽にご返信ください。` },
    zh: { subject: (h) => `👋 您的 ${h} 小时 VIP 通行证已激活，别错过！`, headline: "您的 24 小时 VIP 通行证已就绪", badge: "VIP 通行证提醒", codeLabel: "您的 VIP 访问码", cta: "打开我的 VIP 专区",
      text: (n, e, h) => `${n ? `${n}，您好` : "您好"}！\n\n温馨提醒：您的 ${h} 小时 VIP 通行证已激活${e ? `（有效期至 ${e}）` : ""}，但我们注意到您激活后还未打开 ApazPlayer。\n\n请打开或刷新应用立即体验！如有任何问题或需要协助，请直接回复此邮件或在 VIP 专区联系我们。` },
    ru: { subject: (h) => `👋 Ваш VIP-пропуск на ${h} ч активен и ждёт вас!`, headline: "Ваш VIP-пропуск готов к работе", badge: "Напоминание VIP", codeLabel: "Ваш VIP-код доступа", cta: "Открыть VIP-кабинет",
      text: (n, e, h) => `Здравствуйте${n ? `, ${n}` : ""}!\n\nНебольшое напоминание: ваш VIP-пропуск на ${h} часов активен${e ? ` (до ${e})` : ""}, но мы заметили, что вы ещё не открывали ApazPlayer после активации.\n\nПросто откройте или обновите приложение, чтобы воспользоваться им. Если нужна помощь — ответьте на это письмо или напишите нам в VIP-кабинете.` },
    de: { subject: (h) => `👋 Dein ${h}-Std.-VIP-Pass ist aktiv und wartet auf dich!`, headline: "Dein 24-Std.-VIP-Pass ist bereit", badge: "VIP-Pass-Erinnerung", codeLabel: "Dein VIP-Zugangscode", cta: "Meinen VIP-Bereich öffnen",
      text: (n, e, h) => `Hallo ${n || ""},\n\nkurze Erinnerung: Dein ${h}-Stunden-VIP-Pass ist aktiv${e ? ` (bis ${e})` : ""}, aber wir haben bemerkt, dass du ApazPlayer seit der Aktivierung noch nicht geöffnet hast.\n\nLass ihn nicht ungenutzt! Öffne oder aktualisiere einfach die App, um sofort loszulegen. Wenn du Hilfe brauchst, antworte auf diese E-Mail oder schreib uns aus deinem VIP-Bereich.` },
    it: { subject: (h) => `👋 Il tuo Pass VIP da ${h} h è attivo e ti aspetta!`, headline: "Il tuo Pass VIP 24 h è pronto", badge: "Promemoria VIP", codeLabel: "Il tuo codice di accesso VIP", cta: "Apri la mia area VIP",
      text: (n, e, h) => `Ciao ${n || ""},\n\nun piccolo promemoria: il tuo Pass VIP da ${h} ore è attivo${e ? ` (fino al ${e})` : ""}, ma abbiamo notato che non hai ancora aperto ApazPlayer dopo l'attivazione.\n\nNon sprecarlo! Apri o aggiorna semplicemente l'app per approfittarne subito. Se ti serve aiuto, rispondi a questa email o scrivici dalla tua area VIP.` },
    nl: { subject: (h) => `👋 Je ${h}-uurs VIP-pas is actief en wacht op je!`, headline: "Je 24-uurs VIP-pas staat klaar", badge: "VIP-pas herinnering", codeLabel: "Je VIP-toegangscode", cta: "Open mijn VIP-omgeving",
      text: (n, e, h) => `Hallo ${n || ""},\n\neen korte herinnering: je VIP-pas van ${h} uur is actief${e ? ` (tot ${e})` : ""}, maar we zagen dat je ApazPlayer sinds de activering nog niet hebt geopend.\n\nLaat hem niet verloren gaan! Open of vernieuw de app om er direct van te genieten. Hulp nodig? Beantwoord deze e-mail of stuur ons een bericht vanuit je VIP-omgeving.` },
    pl: { subject: (h) => `👋 Twój ${h}-godzinny VIP Pass jest aktywny i czeka!`, headline: "Twój VIP Pass 24 godz. jest gotowy", badge: "Przypomnienie VIP", codeLabel: "Twój kod dostępu VIP", cta: "Otwórz moją strefę VIP",
      text: (n, e, h) => `Cześć ${n || ""},\n\nkrótkie przypomnienie: Twój ${h}-godzinny VIP Pass jest aktywny${e ? ` (do ${e})` : ""}, ale zauważyliśmy, że nie otwierałeś jeszcze ApazPlayer od aktywacji.\n\nNie przegap go! Otwórz lub odśwież aplikację, aby od razu zacząć. Potrzebujesz pomocy? Odpowiedz na tę wiadomość lub napisz ze strefy VIP.` },
    tr: { subject: (h) => `👋 ${h} saatlik VIP Pass'ınız aktif ve sizi bekliyor!`, headline: "24 saatlik VIP Pass'ınız hazır", badge: "VIP Pass hatırlatması", codeLabel: "VIP erişim kodunuz", cta: "VIP alanımı aç",
      text: (n, e, h) => `Merhaba ${n || ""},\n\nkısa bir hatırlatma: ${h} saatlik VIP Pass'ınız aktif${e ? ` (${e} tarihine kadar)` : ""}, ancak aktivasyondan beri ApazPlayer'ı henüz açmadığınızı fark ettik.\n\nBoşa gitmesin! Hemen yararlanmak için uygulamayı açın veya yenileyin. Yardım gerekirse bu e-postayı yanıtlayın veya VIP alanınızdan yazın.` },
  },
};

function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "https://panel.apazplayer.com").replace(/\/$/, "");
}

export async function sendBonusEmail(params: {
  kind: Kind;
  to: string;
  name: string;
  lang: MailLocale;
  endsAt?: Date | null;
  memberCode?: string | null;
  durationHours?: number | null;
}): Promise<void> {
  const lang: MailLocale = resolveChatLocale(params.lang);
  const c = COPY[params.kind][lang];
  const hours = params.durationHours && params.durationHours > 0 ? params.durationHours : BONUS_HOURS;
  const endLabel = params.endsAt
    ? params.endsAt.toLocaleString(lang === "fr" ? "fr-FR" : lang, { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" })
    : "";
  const cleanCode = (params.memberCode || "").trim().toUpperCase();
  const qs = new URLSearchParams();
  if (cleanCode) qs.set("code", cleanCode);
  qs.set("lang", lang);
  const ctaUrl = `${appUrl()}/vip?${qs.toString()}`;

  await sendSupportEmail({
    to: params.to,
    subject: c.subject(hours),
    text: c.text(params.name || "", endLabel, hours),
    includeSignature: true,
    headline: c.headline,
    badge: c.badge,
    ctaLabel: c.cta,
    ctaUrl,
    ...(cleanCode ? { highlightCode: { label: c.codeLabel, value: cleanCode } } : {}),
    lang,
  });
}

/** Alerte interne envoyée à la boîte support lorsqu'un client réclame le bonus. */
export async function notifyTeamOfClaim(info: {
  name: string;
  email: string;
  phone: string | null;
  mac: string;
  remaining: number;
}): Promise<void> {
  const cfg = getMailConfig();
  if (!cfg) return;
  await sendSupportEmail({
    to: cfg.user,
    subject: `🎁 Nouveau bonus Pass VIP à activer (${info.remaining} restant${info.remaining > 1 ? "s" : ""})`,
    text: `Un client vient de réclamer son Pass VIP ${BONUS_HOURS} h.\n\nNom : ${info.name}\nE-mail : ${info.email}\nTéléphone : ${info.phone || "—"}\nMAC : ${info.mac}\n\nActivez-le dans le panel admin (onglet VIP) : le décompte démarre à l'activation.`,
    includeSignature: false,
    replyTo: info.email,
  });
}

export async function postVipThreadMessage(
  admin: SupabaseClient,
  params: {
    deviceId?: string | null;
    macAddress?: string | null;
    memberCode: string;
    email: string;
    subject: string;
    body: string;
    category?: string;
    sender?: "user" | "admin";
    unreadByAdmin?: boolean;
    unreadByUser?: boolean;
  }
): Promise<{ sent: boolean; ticketId: string | null }> {
  const sender = params.sender ?? "admin";
  const unreadByAdmin = params.unreadByAdmin ?? sender === "user";
  const unreadByUser = params.unreadByUser ?? sender !== "user";
  const cleanCode = (params.memberCode || "").trim().toUpperCase();
  const mac = params.macAddress ? normalizeMac(params.macAddress) : null;
  const nowIso = new Date().toISOString();

  let existingTicketId: string | null = null;
  const lookups = [];
  if (mac) {
    lookups.push(
      admin
        .from("support_tickets")
        .select("id, updated_at")
        .ilike("mac_address", mac)
        .in("status", ["open", "in_progress"])
        .order("updated_at", { ascending: false })
        .limit(1)
    );
  }
  if (cleanCode) {
    lookups.push(
      admin
        .from("support_tickets")
        .select("id, updated_at")
        .ilike("subject", `[Membre ${cleanCode}]%`)
        .in("status", ["open", "in_progress"])
        .order("updated_at", { ascending: false })
        .limit(1)
    );
  }

  if (lookups.length > 0) {
    const results = await Promise.all(lookups);
    let best: { id: string; updated_at: string } | null = null;
    for (const r of results) {
      const row = r.data?.[0];
      if (row && (!best || (row.updated_at || "") > (best.updated_at || ""))) {
        best = row;
      }
    }
    if (best) existingTicketId = best.id;
  }

  if (existingTicketId) {
    const { error: msgErr } = await admin.from("support_messages").insert({
      ticket_id: existingTicketId,
      sender,
      body: params.body,
    });
    if (msgErr) throw msgErr;
    await admin
      .from("support_tickets")
      .update({
        unread_by_user: unreadByUser,
        unread_by_admin: unreadByAdmin,
        status: "open",
        updated_at: nowIso,
      })
      .eq("id", existingTicketId);
    return { sent: true, ticketId: existingTicketId };
  }

  let platform = "other";
  if (params.deviceId) {
    const { data: dev } = await admin
      .from("devices")
      .select("platform")
      .eq("id", params.deviceId)
      .maybeSingle();
    if (dev?.platform) platform = mapTicketPlatform(String(dev.platform));
  } else if (mac) {
    const { data: dev } = await admin
      .from("devices")
      .select("platform")
      .ilike("mac_address", mac)
      .maybeSingle();
    if (dev?.platform) platform = mapTicketPlatform(String(dev.platform));
  }

  const ticketCode = `MEM-${crypto.randomInt(10000, 99999)}`;
  const accessTokenHash = hashSecret(crypto.randomBytes(24).toString("hex"));
  const ticketEmail =
    (params.email || "").trim().toLowerCase() ||
    `${(cleanCode || "vip").toLowerCase()}@member.apazplayer.local`;
  const subjectPrefix = cleanCode ? `[Membre ${cleanCode}] ` : "";
  const subject = `${subjectPrefix}${params.subject}`.slice(0, 140);

  const { data: ticket, error: tktErr } = await admin
    .from("support_tickets")
    .insert({
      ticket_code: ticketCode,
      access_token_hash: accessTokenHash,
      email: ticketEmail,
      mac_address: mac,
      platform,
      category: params.category || "activation",
      subject,
      status: "open",
      unread_by_admin: unreadByAdmin,
      unread_by_user: unreadByUser,
    })
    .select("id")
    .single();

  if (tktErr || !ticket) {
    throw tktErr || new Error("Failed to create VIP message thread");
  }

  const { error: msgErr } = await admin.from("support_messages").insert({
    ticket_id: ticket.id,
    sender,
    body: params.body,
  });
  if (msgErr) throw msgErr;

  return { sent: true, ticketId: ticket.id };
}

/**
 * Poste automatiquement un message de prise en charge dans la messagerie VIP du client
 * dès qu'il réclame son Pass VIP offert (24 h), afin qu'il voie immédiatement l'état
 * dans sa messagerie du panel en plus de l'e-mail.
 */
export async function postBonusReceivedVipMessage(
  admin: SupabaseClient,
  params: {
    deviceId?: string | null;
    macAddress?: string | null;
    memberCode: string;
    email: string;
    name: string;
    lang: MailLocale;
    durationHours?: number;
    keepUnreadForAdmin?: boolean;
  }
): Promise<{ sent: boolean; ticketId: string | null }> {
  const lang: MailLocale = resolveChatLocale(params.lang);
  const copy = CHAT_COPY[lang];
  const hours = params.durationHours && params.durationHours > 0 ? params.durationHours : BONUS_HOURS;
  const cleanName = (params.name || "").trim();

  return postVipThreadMessage(admin, {
    deviceId: params.deviceId,
    macAddress: params.macAddress,
    memberCode: params.memberCode,
    email: params.email,
    subject: copy.receivedSubject(hours),
    body: copy.received(cleanName, hours),
    category: "activation",
    sender: "admin",
    unreadByAdmin: params.keepUnreadForAdmin ?? false,
    unreadByUser: true,
  });
}

/**
 * Poste automatiquement un message de bienvenue/activation dans la messagerie VIP du client
 * (réutilise un fil ouvert existant ou ouvre une nouvelle conversation) dans sa langue.
 */
export async function postBonusActivatedVipMessage(
  admin: SupabaseClient,
  params: {
    deviceId?: string | null;
    macAddress?: string | null;
    memberCode: string;
    email: string;
    name: string;
    lang: MailLocale;
    endsAt: Date;
    durationHours: number;
    extended?: boolean;
  }
): Promise<{ sent: boolean; ticketId: string | null }> {
  const lang: MailLocale = resolveChatLocale(params.lang);
  const copy = CHAT_COPY[lang];
  const hours = params.durationHours > 0 ? params.durationHours : BONUS_HOURS;
  const endLabel = params.endsAt.toLocaleString(lang === "fr" ? "fr-FR" : lang, {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Paris",
  });
  const cleanName = (params.name || "").trim();
  const body = params.extended
    ? copy.extended(cleanName, endLabel, hours)
    : copy.activated(cleanName, endLabel, hours);

  return postVipThreadMessage(admin, {
    deviceId: params.deviceId,
    macAddress: params.macAddress,
    memberCode: params.memberCode,
    email: params.email,
    subject: copy.subject(hours),
    body,
    category: "activation",
  });
}

/**
 * Poste un message de suivi 24 h après activation dans la messagerie VIP du client
 * (retour sur son utilisation + proposition de renouvellement 24 h ou de suite).
 */
export async function postBonusFollowupVipMessage(
  admin: SupabaseClient,
  params: {
    deviceId?: string | null;
    macAddress?: string | null;
    memberCode: string;
    email: string;
    name: string;
    lang: MailLocale;
    durationHours: number;
  }
): Promise<{ sent: boolean; ticketId: string | null }> {
  const lang: MailLocale = resolveChatLocale(params.lang);
  const copy = CHAT_COPY[lang];
  const hours = params.durationHours > 0 ? params.durationHours : BONUS_HOURS;
  const cleanName = (params.name || "").trim();

  return postVipThreadMessage(admin, {
    deviceId: params.deviceId,
    macAddress: params.macAddress,
    memberCode: params.memberCode,
    email: params.email,
    subject: copy.followupSubject,
    body: copy.followup(cleanName, hours),
    category: "support",
  });
}

/**
 * Poste un message de relance douce dans la messagerie VIP d'un client ayant un Pass 24 h actif
 * mais qui ne s'est pas encore connecté sur ApazPlayer depuis l'activation.
 */
export async function postBonusNudgeVipMessage(
  admin: SupabaseClient,
  params: {
    deviceId?: string | null;
    macAddress?: string | null;
    memberCode: string;
    email: string;
    name: string;
    lang: MailLocale;
    endsAt?: Date | null;
    durationHours?: number;
  }
): Promise<{ sent: boolean; ticketId: string | null }> {
  const lang: MailLocale = resolveChatLocale(params.lang);
  const copy = CHAT_COPY[lang];
  const hours = params.durationHours && params.durationHours > 0 ? params.durationHours : BONUS_HOURS;
  const endLabel = params.endsAt
    ? params.endsAt.toLocaleString(lang === "fr" ? "fr-FR" : lang, {
        dateStyle: "long",
        timeStyle: "short",
        timeZone: "Europe/Paris",
      })
    : "";
  const cleanName = (params.name || "").trim();

  return postVipThreadMessage(admin, {
    deviceId: params.deviceId,
    macAddress: params.macAddress,
    memberCode: params.memberCode,
    email: params.email,
    subject: copy.nudgeSubject(hours),
    body: copy.nudge(cleanName, endLabel, hours),
    category: "activation",
  });
}

/**
 * Poste un message chaleureux avant expiration d'un Pass VIP 24 h / 48 h dans la messagerie VIP
 * pour prendre des nouvelles et proposer de continuer l'aventure avec un autre Pass VIP.
 */
export async function postPassEndingSoonVipMessage(
  admin: SupabaseClient,
  params: {
    deviceId?: string | null;
    macAddress?: string | null;
    memberCode: string;
    email: string;
    name: string;
    lang: MailLocale;
    endsAt?: Date | null;
    durationHours?: number;
  }
): Promise<{ sent: boolean; ticketId: string | null }> {
  const lang: MailLocale = resolveChatLocale(params.lang);
  const copy = CHAT_COPY[lang];
  const hours = params.durationHours && params.durationHours > 0 ? params.durationHours : 48;
  const endLabel = params.endsAt
    ? params.endsAt.toLocaleString(lang === "fr" ? "fr-FR" : lang, {
        dateStyle: "long",
        timeStyle: "short",
        timeZone: "Europe/Paris",
      })
    : "";
  const cleanName = (params.name || "").trim();

  return postVipThreadMessage(admin, {
    deviceId: params.deviceId,
    macAddress: params.macAddress,
    memberCode: params.memberCode,
    email: params.email,
    subject: copy.endingSubject(hours),
    body: copy.ending(cleanName, endLabel, hours),
    category: "support",
  });
}
