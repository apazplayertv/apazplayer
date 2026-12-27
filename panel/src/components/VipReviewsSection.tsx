"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  Clock,
  Film,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  MessageSquarePlus,
  Pencil,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type { PanelLang } from "@/lib/i18n";
import { trackVipEvent } from "@/lib/vip-analytics";
import {
  ALLOWED_REVIEW_MEDIA_ACCEPT,
  getReviewMediaType,
  MAX_REVIEW_PHOTO_BYTES,
  MAX_REVIEW_VIDEO_BYTES,
  type PublicVipReview,
  type VipReviewMediaType,
} from "@/lib/vip-reviews";

interface ReviewsPayload {
  enabled: boolean;
  reviews: PublicVipReview[];
  stats: { count: number; average: number };
  my_review: PublicVipReview | null;
  can_submit: boolean;
}

interface ReviewCopy {
  badge: string;
  title: string;
  sub: string;
  reviewsCount: (n: number) => string;
  writeBtn: string;
  editBtn: string;
  emptyTitle: string;
  emptySub: string;
  formTitle: string;
  formSub: string;
  ratingLabel: string;
  namePlaceholder: string;
  commentPlaceholder: string;
  photoLabel: string;
  photoHint: string;
  photoUploading: string;
  photoRemove: string;
  submitBtn: string;
  submitting: string;
  cancelBtn: string;
  deleteBtn: string;
  pendingBadge: string;
  pendingNote: string;
  rejectedBadge: string;
  rejectedNote: string;
  featuredBadge: string;
  mineBadge: string;
  submittedOk: string;
  errGeneric: string;
  errPhoto: string;
}

const COPY: Record<PanelLang, ReviewCopy> = {
  fr: {
    badge: "Avis membres vérifiés",
    title: "Ce que pensent nos membres",
    sub: "Retours authentiques et photos d'interface partagés par la communauté ApazPlayer.",
    reviewsCount: (n) => (n === 1 ? "1 avis vérifié" : `${n} avis vérifiés`),
    writeBtn: "Laisser mon avis",
    editBtn: "Modifier mon avis",
    emptyTitle: "Soyez parmi les premiers à partager votre expérience",
    emptySub: "Partagez votre ressenti et une photo de votre interface ApazPlayer avec les autres membres.",
    formTitle: "Partagez votre avis",
    formSub: "Votre retour aide les autres membres à découvrir ApazPlayer.",
    ratingLabel: "Votre note",
    namePlaceholder: "Votre prénom ou pseudo",
    commentPlaceholder: "Racontez votre expérience (qualité, fluidité, accompagnement…)…",
    photoLabel: "Ajouter une photo ou courte vidéo de votre interface",
    photoHint: "Optionnel · Photo (max 5 Mo) ou vidéo MP4/MOV/WEBM (max 25 Mo) · Masquez vos identifiants",
    photoUploading: "Envoi en cours…",
    photoRemove: "Retirer le média",
    submitBtn: "Publier mon avis",
    submitting: "Envoi…",
    cancelBtn: "Annuler",
    deleteBtn: "Supprimer",
    pendingBadge: "En cours de validation",
    pendingNote: "Merci ! Votre avis est en cours de vérification rapide par notre équipe avant publication.",
    rejectedBadge: "Non publié",
    rejectedNote: "Cet avis n'a pas pu être publié. Vous pouvez le modifier et le renvoyer.",
    featuredBadge: "Coup de cœur",
    mineBadge: "Votre avis",
    submittedOk: "Merci ! Votre avis a bien été envoyé et sera publié après validation rapide.",
    errGeneric: "Impossible d'enregistrer votre avis pour le moment.",
    errPhoto: "Impossible d'envoyer cette photo.",
  },
  en: {
    badge: "Verified member reviews",
    title: "What our members say",
    sub: "Authentic feedback and interface photos shared by the ApazPlayer community.",
    reviewsCount: (n) => (n === 1 ? "1 verified review" : `${n} verified reviews`),
    writeBtn: "Leave a review",
    editBtn: "Edit my review",
    emptyTitle: "Be among the first to share your experience",
    emptySub: "Share your feedback and a photo of your ApazPlayer interface with other members.",
    formTitle: "Share your review",
    formSub: "Your feedback helps other members discover ApazPlayer.",
    ratingLabel: "Your rating",
    namePlaceholder: "Your name or nickname",
    commentPlaceholder: "Tell us about your experience (quality, smoothness, support…)…",
    photoLabel: "Add a photo or short video of your interface",
    photoHint: "Optional · Photo (max 5 MB) or video MP4/MOV/WEBM (max 25 MB) · Hide any credentials",
    photoUploading: "Uploading…",
    photoRemove: "Remove media",
    submitBtn: "Publish my review",
    submitting: "Sending…",
    cancelBtn: "Cancel",
    deleteBtn: "Delete",
    pendingBadge: "Pending review",
    pendingNote: "Thank you! Our team is quickly reviewing your post before publishing it.",
    rejectedBadge: "Not published",
    rejectedNote: "This review could not be published. You can edit and resubmit it.",
    featuredBadge: "Featured",
    mineBadge: "Your review",
    submittedOk: "Thank you! Your review has been sent and will appear after quick moderation.",
    errGeneric: "Unable to save your review right now.",
    errPhoto: "Unable to upload this photo.",
  },
  es: {
    badge: "Opiniones de miembros verificados",
    title: "Lo que opinan nuestros miembros",
    sub: "Comentarios reales y fotos de interfaz compartidas por la comunidad ApazPlayer.",
    reviewsCount: (n) => (n === 1 ? "1 opinión verificada" : `${n} opiniones verificadas`),
    writeBtn: "Dejar mi opinión",
    editBtn: "Editar mi opinión",
    emptyTitle: "Sé de los primeros en compartir tu experiencia",
    emptySub: "Comparte tu valoración y una foto de tu interfaz ApazPlayer con los demás miembros.",
    formTitle: "Comparte tu opinión",
    formSub: "Tu experiencia ayuda a otros miembros a descubrir ApazPlayer.",
    ratingLabel: "Tu valoración",
    namePlaceholder: "Tu nombre o alias",
    commentPlaceholder: "Cuéntanos tu experiencia (calidad, fluidez, soporte…)…",
    photoLabel: "Añadir una foto o vídeo corto de tu interfaz",
    photoHint: "Opcional · Foto (máx. 5 MB) o vídeo MP4/MOV/WEBM (máx. 25 MB) · Oculta tus credenciales",
    photoUploading: "Subiendo…",
    photoRemove: "Quitar archivo",
    submitBtn: "Publicar mi opinión",
    submitting: "Enviando…",
    cancelBtn: "Cancelar",
    deleteBtn: "Eliminar",
    pendingBadge: "En revisión",
    pendingNote: "¡Gracias! Nuestro equipo revisará rápidamente tu opinión antes de publicarla.",
    rejectedBadge: "No publicado",
    rejectedNote: "Esta opinión no pudo publicarse. Puedes editarla y enviarla de nuevo.",
    featuredBadge: "Destacado",
    mineBadge: "Tu opinión",
    submittedOk: "¡Gracias! Tu opinión se ha enviado y se publicará tras una breve revisión.",
    errGeneric: "No se pudo guardar tu opinión ahora.",
    errPhoto: "No se pudo subir esta foto.",
  },
  pt: {
    badge: "Avaliações verificadas",
    title: "O que dizem nossos membros",
    sub: "Feedback real e fotos da interface compartilhadas pela comunidade ApazPlayer.",
    reviewsCount: (n) => (n === 1 ? "1 avaliação verificada" : `${n} avaliações verificadas`),
    writeBtn: "Deixar minha avaliação",
    editBtn: "Editar minha avaliação",
    emptyTitle: "Seja um dos primeiros a compartilhar sua experiência",
    emptySub: "Compartilhe sua opinião e uma foto da sua interface ApazPlayer com os outros membros.",
    formTitle: "Compartilhe sua avaliação",
    formSub: "Seu feedback ajuda outros membros a conhecer o ApazPlayer.",
    ratingLabel: "Sua nota",
    namePlaceholder: "Seu nome ou apelido",
    commentPlaceholder: "Conte como está sendo sua experiência (qualidade, fluidez, suporte…)…",
    photoLabel: "Adicionar uma foto ou vídeo curto da sua interface",
    photoHint: "Opcional · Foto (máx. 5 MB) ou vídeo MP4/MOV/WEBM (máx. 25 MB) · Oculte credenciais",
    photoUploading: "Enviando…",
    photoRemove: "Remover mídia",
    submitBtn: "Publicar minha avaliação",
    submitting: "Enviando…",
    cancelBtn: "Cancelar",
    deleteBtn: "Excluir",
    pendingBadge: "Em análise",
    pendingNote: "Obrigado! Nossa equipe está validando rapidamente sua avaliação antes de publicar.",
    rejectedBadge: "Não publicado",
    rejectedNote: "Esta avaliação não pôde ser publicada. Você pode editar e reenviar.",
    featuredBadge: "Destaque",
    mineBadge: "Sua avaliação",
    submittedOk: "Obrigado! Sua avaliação foi enviada e será publicada após rápida validação.",
    errGeneric: "Não foi possível salvar sua avaliação agora.",
    errPhoto: "Não foi possível enviar esta foto.",
  },
  ar: {
    badge: "آراء الأعضاء الموثقين",
    title: "ماذا يقول أعضاؤنا",
    sub: "تجارب حقيقية وصور للواجهة يشاركها مجتمع ApazPlayer.",
    reviewsCount: (n) => (n === 1 ? "تقييم موثق واحد" : `${n} تقييمات موثقة`),
    writeBtn: "أضف تقييمك",
    editBtn: "تعديل تقييمي",
    emptyTitle: "كن من أوائل من يشاركون تجربتهم",
    emptySub: "شارك رأيك وصورة لواجهة ApazPlayer مع بقية الأعضاء.",
    formTitle: "شارك تقييمك",
    formSub: "رأيك يساعد الأعضاء الآخرين على اكتشاف ApazPlayer.",
    ratingLabel: "تقييمك",
    namePlaceholder: "اسمك أو اسمك المستعار",
    commentPlaceholder: "اكتب تجربتك (الجودة، السلاسة، الدعم…)…",
    photoLabel: "إضافة صورة أو فيديو قصير لواجهتك",
    photoHint: "اختياري · صورة (حتى 5 ميغابايت) أو فيديو MP4/MOV/WEBM (حتى 25 ميغابايت) · أخفِ بيانات الدخول",
    photoUploading: "جاري الرفع…",
    photoRemove: "إزالة الملف",
    submitBtn: "نشر تقييمي",
    submitting: "جاري الإرسال…",
    cancelBtn: "إلغاء",
    deleteBtn: "حذف",
    pendingBadge: "قيد المراجعة",
    pendingNote: "شكراً لك! يراجع فريقنا تقييمك بسرعة قبل نشره.",
    rejectedBadge: "غير منشور",
    rejectedNote: "تعذر نشر هذا التقييم. يمكنك تعديله وإعادة إرساله.",
    featuredBadge: "مميز",
    mineBadge: "تقييمك",
    submittedOk: "شكراً لك! تم إرسال تقييمك وسيظهر بعد مراجعة سريعة.",
    errGeneric: "تعذر حفظ تقييمك حالياً.",
    errPhoto: "تعذر رفع هذه الصورة.",
  },
  ja: {
    badge: "認証済みメンバーレビュー",
    title: "メンバーの声",
    sub: "ApazPlayerコミュニティのリアルな感想と画面スクリーンショット。",
    reviewsCount: (n) => `${n}件の認証済みレビュー`,
    writeBtn: "レビューを書く",
    editBtn: "レビューを編集",
    emptyTitle: "最初のレビューを投稿してみませんか？",
    emptySub: "ApazPlayerの感想や画面の写真を他のメンバーと共有しましょう。",
    formTitle: "レビューを投稿",
    formSub: "あなたの感想が他のメンバーの参考になります。",
    ratingLabel: "評価",
    namePlaceholder: "お名前またはニックネーム",
    commentPlaceholder: "使い心地（画質、動作の滑らかさ、サポートなど）を教えてください…",
    photoLabel: "画面の写真または短い動画を追加",
    photoHint: "任意 · 写真（最大5MB）または動画 MP4/MOV/WEBM（最大25MB）· 個人情報は隠してください",
    photoUploading: "アップロード中…",
    photoRemove: "メディアを削除",
    submitBtn: "レビューを送信",
    submitting: "送信中…",
    cancelBtn: "キャンセル",
    deleteBtn: "削除",
    pendingBadge: "確認中",
    pendingNote: "ありがとうございます！公開前にスタッフが確認しています。",
    rejectedBadge: "非公開",
    rejectedNote: "公開できませんでした。編集して再送信できます。",
    featuredBadge: "おすすめ",
    mineBadge: "あなたのレビュー",
    submittedOk: "ありがとうございます！確認後に公開されます。",
    errGeneric: "レビューを保存できませんでした。",
    errPhoto: "写真をアップロードできませんでした。",
  },
  zh: {
    badge: "认证会员评价",
    title: "会员真实评价",
    sub: "来自 ApazPlayer 社区成员的真实反馈与界面实拍图。",
    reviewsCount: (n) => `${n} 条认证评价`,
    writeBtn: "写下我的评价",
    editBtn: "修改我的评价",
    emptyTitle: "成为首批分享体验的会员",
    emptySub: "与其他会员分享您的使用感受以及 ApazPlayer 界面照片。",
    formTitle: "分享您的评价",
    formSub: "您的反馈可以帮助更多会员了解 ApazPlayer。",
    ratingLabel: "您的评分",
    namePlaceholder: "您的昵称或称呼",
    commentPlaceholder: "分享您的使用体验（画质、流畅度、服务支持等）…",
    photoLabel: "上传您的界面照片或短视频",
    photoHint: "可选 · 图片（最大 5 MB）或视频 MP4/MOV/WEBM（最大 25 MB）· 请遮挡账号信息",
    photoUploading: "正在上传…",
    photoRemove: "移除文件",
    submitBtn: "发布我的评价",
    submitting: "提交中…",
    cancelBtn: "取消",
    deleteBtn: "删除",
    pendingBadge: "审核中",
    pendingNote: "感谢反馈！我们的团队将在快速审核后发布您的评价。",
    rejectedBadge: "未发布",
    rejectedNote: "该评价未能发布，您可以修改后重新提交。",
    featuredBadge: "精选",
    mineBadge: "我的评价",
    submittedOk: "感谢您的评价！审核通过后将立即展示。",
    errGeneric: "暂时无法保存评价，请重试。",
    errPhoto: "无法上传该照片。",
  },
  ru: {
    badge: "Проверенные отзывы участников",
    title: "Отзывы наших участников",
    sub: "Реальные впечатления и фото интерфейса от сообщества ApazPlayer.",
    reviewsCount: (n) => `${n} проверенных отзывов`,
    writeBtn: "Оставить отзыв",
    editBtn: "Изменить отзыв",
    emptyTitle: "Станьте одним из первых, кто поделится впечатлением",
    emptySub: "Расскажите о своём опыте и прикрепите фото интерфейса ApazPlayer.",
    formTitle: "Поделитесь отзывом",
    formSub: "Ваш отзыв помогает другим участникам узнать больше об ApazPlayer.",
    ratingLabel: "Ваша оценка",
    namePlaceholder: "Ваше имя или ник",
    commentPlaceholder: "Расскажите о впечатлениях (качество, плавность, поддержка…)…",
    photoLabel: "Добавить фото или короткое видео интерфейса",
    photoHint: "Необязательно · Фото (до 5 МБ) или видео MP4/MOV/WEBM (до 25 МБ) · Скройте личные данные",
    photoUploading: "Загрузка…",
    photoRemove: "Удалить файл",
    submitBtn: "Опубликовать отзыв",
    submitting: "Отправка…",
    cancelBtn: "Отмена",
    deleteBtn: "Удалить",
    pendingBadge: "На модерации",
    pendingNote: "Спасибо! Наша команда быстро проверит отзыв перед публикацией.",
    rejectedBadge: "Не опубликован",
    rejectedNote: "Отзыв не прошёл модерацию. Вы можете изменить его и отправить снова.",
    featuredBadge: "Выбор команды",
    mineBadge: "Ваш отзыв",
    submittedOk: "Спасибо! Отзыв отправлен и появится после быстрой проверки.",
    errGeneric: "Не удалось сохранить отзыв.",
    errPhoto: "Не удалось загрузить фото.",
  },
  de: {
    badge: "Überprüfte Mitgliederbewertungen",
    title: "Was unsere Mitglieder sagen",
    sub: "Echtes Feedback und Interface-Fotos, die von der ApazPlayer-Community geteilt werden.",
    reviewsCount: (n) => (n === 1 ? "1 überprüfte Bewertung" : `${n} überprüfte Bewertungen`),
    writeBtn: "Eine Bewertung hinterlassen",
    editBtn: "Meine Bewertung bearbeiten",
    emptyTitle: "Sei einer der Ersten, der seine Erfahrung teilt",
    emptySub: "Teile dein Feedback und ein Foto deiner ApazPlayer-Oberfläche mit anderen Mitgliedern.",
    formTitle: "Teile deine Bewertung",
    formSub: "Dein Feedback hilft anderen Mitgliedern, ApazPlayer zu entdecken.",
    ratingLabel: "Deine Bewertung",
    namePlaceholder: "Dein Name oder Spitzname",
    commentPlaceholder: "Erzähle uns von deiner Erfahrung (Qualität, Flüssigkeit, Support…)…",
    photoLabel: "Füge ein Foto oder kurzes Video deiner Oberfläche hinzu",
    photoHint: "Optional · Foto (max. 5 MB) oder Video MP4/MOV/WEBM (max. 25 MB) · Verstecke alle Zugangsdaten",
    photoUploading: "Wird hochgeladen…",
    photoRemove: "Medien entfernen",
    submitBtn: "Meine Bewertung veröffentlichen",
    submitting: "Wird gesendet…",
    cancelBtn: "Abbrechen",
    deleteBtn: "Löschen",
    pendingBadge: "Überprüfung ausstehend",
    pendingNote: "Danke! Unser Team überprüft schnell deinen Beitrag, bevor er veröffentlicht wird.",
    rejectedBadge: "Nicht veröffentlicht",
    rejectedNote: "Diese Bewertung konnte nicht veröffentlicht werden. Du kannst sie bearbeiten und erneut einreichen.",
    featuredBadge: "Hervorgehoben",
    mineBadge: "Deine Bewertung",
    submittedOk: "Danke! Deine Bewertung wurde gesendet und wird nach einer kurzen Moderation angezeigt.",
    errGeneric: "Kann deine Bewertung gerade nicht speichern.",
    errPhoto: "Kann dieses Foto nicht hochladen.",
  },
  it: {
    badge: "Recensioni di membri verificati",
    title: "Cosa dicono i nostri membri",
    sub: "Feedback autentico e foto dell'interfaccia condivise dalla comunità ApazPlayer.",
    reviewsCount: (n) => (n === 1 ? "1 recensione verificata" : `${n} recensioni verificate`),
    writeBtn: "Lascia una recensione",
    editBtn: "Modifica la mia recensione",
    emptyTitle: "Sii tra i primi a condividere la tua esperienza",
    emptySub: "Condividi il tuo feedback e una foto della tua interfaccia ApazPlayer con altri membri.",
    formTitle: "Condividi la tua recensione",
    formSub: "Il tuo feedback aiuta altri membri a scoprire ApazPlayer.",
    ratingLabel: "La tua valutazione",
    namePlaceholder: "Il tuo nome o soprannome",
    commentPlaceholder: "Raccontaci della tua esperienza (qualità, fluidità, supporto…)…",
    photoLabel: "Aggiungi una foto o un breve video della tua interfaccia",
    photoHint: "Facoltativo · Foto (max 5 MB) o video MP4/MOV/WEBM (max 25 MB) · Nascondi eventuali credenziali",
    photoUploading: "Caricamento…",
    photoRemove: "Rimuovi media",
    submitBtn: "Pubblica la mia recensione",
    submitting: "Invio…",
    cancelBtn: "Annulla",
    deleteBtn: "Elimina",
    pendingBadge: "In attesa di revisione",
    pendingNote: "Grazie! Il nostro team sta rapidamente esaminando il tuo post prima di pubblicarlo.",
    rejectedBadge: "Non pubblicato",
    rejectedNote: "Questa recensione non è stata pubblicata. Puoi modificarla e reinviarla.",
    featuredBadge: "In evidenza",
    mineBadge: "La tua recensione",
    submittedOk: "Grazie! La tua recensione è stata inviata e apparirà dopo una rapida moderazione.",
    errGeneric: "Impossibile salvare la tua recensione in questo momento.",
    errPhoto: "Impossibile caricare questa foto.",
  },
  nl: {
    badge: "Geverifieerde ledenbeoordelingen",
    title: "Wat onze leden zeggen",
    sub: "Echte feedback en interfacefoto's gedeeld door de ApazPlayer-gemeenschap.",
    reviewsCount: (n) => (n === 1 ? "1 geverifieerde beoordeling" : `${n} geverifieerde beoordelingen`),
    writeBtn: "Een beoordeling achterlaten",
    editBtn: "Mijn beoordeling bewerken",
    emptyTitle: "Wees een van de eersten om je ervaring te delen",
    emptySub: "Deel je feedback en een foto van je ApazPlayer-interface met andere leden.",
    formTitle: "Deel je beoordeling",
    formSub: "Je feedback helpt andere leden ApazPlayer te ontdekken.",
    ratingLabel: "Jouw beoordeling",
    namePlaceholder: "Jouw naam of bijnaam",
    commentPlaceholder: "Vertel ons over je ervaring (kwaliteit, soepelheid, ondersteuning…)…",
    photoLabel: "Voeg een foto of korte video van je interface toe",
    photoHint: "Optioneel · Foto (max 5 MB) of video MP4/MOV/WEBM (max 25 MB) · Verberg eventuele inloggegevens",
    photoUploading: "Uploaden…",
    photoRemove: "Media verwijderen",
    submitBtn: "Publiceer mijn beoordeling",
    submitting: "Verzenden…",
    cancelBtn: "Annuleren",
    deleteBtn: "Verwijderen",
    pendingBadge: "In afwachting van beoordeling",
    pendingNote: "Bedankt! Ons team beoordeelt snel je bericht voordat het wordt gepubliceerd.",
    rejectedBadge: "Niet gepubliceerd",
    rejectedNote: "Deze beoordeling kon niet worden gepubliceerd. Je kunt deze bewerken en opnieuw indienen.",
    featuredBadge: "Uitgelicht",
    mineBadge: "Jouw beoordeling",
    submittedOk: "Bedankt! Je beoordeling is verzonden en zal verschijnen na een snelle moderatie.",
    errGeneric: "Kan je beoordeling op dit moment niet opslaan.",
    errPhoto: "Kan deze foto niet uploaden.",
  },
  pl: {
    badge: "Zweryfikowane opinie członków",
    title: "Co mówią nasi użytkownicy",
    sub: "Prawdziwe opinie i zdjęcia interfejsu udostępnione przez społeczność ApazPlayer.",
    reviewsCount: (n) => (n === 1 ? "1 zweryfikowana opinia" : `${n} zweryfikowanych opinii`),
    writeBtn: "Dodaj opinię",
    editBtn: "Edytuj moją opinię",
    emptyTitle: "Podziel się swoją opinią jako jeden z pierwszych",
    emptySub: "Pokaż swoją opinię i zdjęcie interfejsu ApazPlayer innym członkom.",
    formTitle: "Dodaj opinię",
    formSub: "Twoja opinia pomaga innym odkryć ApazPlayer.",
    ratingLabel: "Twoja ocena",
    namePlaceholder: "Twoje imię lub pseudonim",
    commentPlaceholder: "Opisz swoje wrażenia (jakość, płynność, wsparcie…)…",
    photoLabel: "Dodaj zdjęcie lub krótki film interfejsu",
    photoHint: "Opcjonalne · Zdjęcie (maks. 5 MB) lub wideo MP4/MOV/WEBM (maks. 25 MB) · Ukryj dane logowania",
    photoUploading: "Przesyłanie…",
    photoRemove: "Usuń media",
    submitBtn: "Opublikuj opinię",
    submitting: "Wysyłanie…",
    cancelBtn: "Anuluj",
    deleteBtn: "Usuń",
    pendingBadge: "Oczekuje na moderację",
    pendingNote: "Dziękujemy! Nasz zespół szybko sprawdzi opinię przed publikacją.",
    rejectedBadge: "Nieopublikowana",
    rejectedNote: "Ta opinia nie mogła zostać opublikowana. Możesz ją poprawić i wysłać ponownie.",
    featuredBadge: "Wyróżniona",
    mineBadge: "Twoja opinia",
    submittedOk: "Dziękujemy! Opinia została wysłana i pojawi się po szybkiej moderacji.",
    errGeneric: "Nie można teraz zapisać opinii.",
    errPhoto: "Nie udało się przesłać zdjęcia.",
  },
  tr: {
    badge: "Doğrulanmış üye yorumları",
    title: "Üyelerimiz ne diyor",
    sub: "ApazPlayer topluluğu tarafından paylaşılan gerçek yorumlar ve arayüz görselleri.",
    reviewsCount: (n) => (n === 1 ? "1 doğrulanmış yorum" : `${n} doğrulanmış yorum`),
    writeBtn: "Yorum bırak",
    editBtn: "Yorumumu düzenle",
    emptyTitle: "Deneyiminizi ilk paylaşanlardan olun",
    emptySub: "Geri bildiriminizi ve ApazPlayer arayüz fotoğrafınızı diğer üyelerle paylaşın.",
    formTitle: "Yorumunuzu paylaşın",
    formSub: "Görüşünüz diğer üyelerin ApazPlayer'ı keşfetmesine yardımcı olur.",
    ratingLabel: "Puanınız",
    namePlaceholder: "Adınız veya takma adınız",
    commentPlaceholder: "Deneyiminizi anlatın (kalite, akıcılık, destek…)…",
    photoLabel: "Arayüzünüzün fotoğrafını veya kısa videosunu ekleyin",
    photoHint: "İsteğe bağlı · Fotoğraf (maks. 5 MB) veya video MP4/MOV/WEBM (maks. 25 MB) · Giriş bilgilerini gizleyin",
    photoUploading: "Yükleniyor…",
    photoRemove: "Medyayı kaldır",
    submitBtn: "Yorumumu yayınla",
    submitting: "Gönderiliyor…",
    cancelBtn: "İptal",
    deleteBtn: "Sil",
    pendingBadge: "İnceleme bekliyor",
    pendingNote: "Teşekkürler! Ekibimiz yayınlamadan önce yorumunuzu kısaca inceleyecektir.",
    rejectedBadge: "Yayınlanmadı",
    rejectedNote: "Bu yorum yayınlanamadı. Düzenleyip tekrar gönderebilirsiniz.",
    featuredBadge: "Öne çıkan",
    mineBadge: "Yorumunuz",
    submittedOk: "Teşekkürler! Yorumunuz gönderildi ve hızlı moderasyondan sonra görünecektir.",
    errGeneric: "Yorumunuz şu anda kaydedilemiyor.",
    errPhoto: "Bu fotoğraf yüklenemedi.",
  },
};

function formatReviewDate(iso: string, lang: PanelLang): string {
  try {
    const locale =
      lang === "fr"
        ? "fr-FR"
        : lang === "es"
        ? "es-ES"
        : lang === "pt"
        ? "pt-PT"
        : lang === "ar"
        ? "ar"
        : lang === "ja"
        ? "ja-JP"
        : lang === "zh"
        ? "zh-CN"
        : lang === "ru"
        ? "ru-RU"
        : "en-US";
    return new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short" });
  } catch {
    return "";
  }
}

function StarsRow({ rating, size = "sm" }: { rating: number; size?: "sm" | "md" }) {
  const cls = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating}/5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${cls} ${
            n <= rating ? "fill-amber-300 text-amber-300" : "text-white/20"
          }`}
        />
      ))}
    </div>
  );
}

export function VipReviewsSection({
  lang,
  defaultName,
  collapsible = false,
  defaultOpen = true,
}: {
  lang: PanelLang;
  defaultName?: string;
  collapsible?: boolean;
  defaultOpen?: boolean;
}) {
  const c = COPY[lang] || COPY.fr;
  const [sectionOpen, setSectionOpen] = useState(collapsible ? defaultOpen : true);
  const [data, setData] = useState<ReviewsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);

  const [rating, setRating] = useState(5);
  const [authorName, setAuthorName] = useState(defaultName || "");
  const [comment, setComment] = useState("");
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<VipReviewMediaType | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ url: string; type: VipReviewMediaType } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/vip/reviews", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as ReviewsPayload;
      setData(json);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (defaultName && !authorName) setAuthorName(defaultName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultName]);

  function openComposer() {
    setError(null);
    setSuccessMsg(null);
    const mine = data?.my_review;
    if (mine) {
      setRating(mine.rating || 5);
      setAuthorName(mine.author_name || defaultName || "");
      setComment(mine.comment || "");
      setPhotoPath(mine.photo_path || null);
      setPhotoUrl(mine.photo_url || null);
      setMediaType(mine.media_type || getReviewMediaType(mine.photo_path || mine.photo_url));
    } else {
      setRating(5);
      setAuthorName(defaultName || "");
      setComment("");
      setPhotoPath(null);
      setPhotoUrl(null);
      setMediaType(null);
    }
    setUploadProgress(0);
    setFormOpen(true);
  }

  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const isVideo =
      file.type.startsWith("video/") || /\.(mp4|mov|webm)$/i.test(file.name || "");
    const maxBytes = isVideo ? MAX_REVIEW_VIDEO_BYTES : MAX_REVIEW_PHOTO_BYTES;
    if (file.size > maxBytes) {
      setError(isVideo ? "Vidéo trop lourde (max 25 Mo)." : "Image trop lourde (max 5 Mo).");
      return;
    }

    setUploadingPhoto(true);
    setUploadProgress(5);
    setError(null);
    try {
      // 1. Request a direct Supabase Storage signed upload URL (bypasses Vercel 4.5 MB limit)
      const signRes = await fetch("/api/vip/reviews/photo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file.name,
          content_type: file.type,
          size: file.size,
        }),
      });
      const signJson = await signRes.json().catch(() => ({}));
      if (!signRes.ok || !signJson.signed_url || !signJson.photo_path) {
        setError(signJson.error || c.errPhoto);
        return;
      }

      // 2. Upload directly to Supabase Storage with live progress
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", signJson.signed_url as string, true);
        xhr.setRequestHeader("Content-Type", (signJson.content_type as string) || file.type || "application/octet-stream");
        xhr.setRequestHeader("x-upsert", "false");
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable && ev.total > 0) {
            setUploadProgress(Math.min(99, Math.max(8, Math.round((ev.loaded / ev.total) * 100))));
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            setUploadProgress(100);
            resolve();
          } else {
            reject(new Error(`HTTP ${xhr.status}`));
          }
        };
        xhr.onerror = () => reject(new Error("Network error"));
        xhr.send(file);
      });

      setPhotoPath(signJson.photo_path as string);
      setPhotoUrl(signJson.photo_url as string);
      setMediaType((signJson.media_type as VipReviewMediaType) || (isVideo ? "video" : "image"));
    } catch {
      setError(c.errPhoto);
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || uploadingPhoto) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/vip/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          author_name: authorName.trim(),
          rating,
          comment: comment.trim(),
          photo_path: photoPath,
          lang,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || c.errGeneric);
        return;
      }
      setFormOpen(false);
      setSuccessMsg(c.submittedOk);
      trackVipEvent({ event_name: "review_submit", category: "reviews", label: `${rating}_stars` });
      await load();
    } catch {
      setError(c.errGeneric);
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteMine() {
    if (deleting) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch("/api/vip/reviews", { method: "DELETE" });
      if (res.ok) {
        setFormOpen(false);
        setSuccessMsg(null);
        await load();
      }
    } finally {
      setDeleting(false);
    }
  }

  if (loading || !data?.enabled) return null;

  const { reviews, stats, my_review: myReview, can_submit: canSubmit } = data;
  const showOwnPendingCard = Boolean(myReview && myReview.status !== "approved");
  const openLabel = lang === "fr" ? "Voir les avis" : lang === "es" ? "Ver opiniones" : lang === "pt" ? "Ver avaliações" : lang === "ar" ? "عرض التقييمات" : lang === "ja" ? "レビューを見る" : lang === "zh" ? "查看评价" : lang === "ru" ? "Открыть отзывы" : lang === "de" ? "Bewertungen" : lang === "it" ? "Vedi recensioni" : lang === "nl" ? "Bekijk reviews" : "View reviews";
  const closeLabel = lang === "fr" ? "Réduire" : lang === "es" ? "Contraer" : lang === "pt" ? "Recolher" : lang === "ar" ? "طي" : lang === "ja" ? "閉じる" : lang === "zh" ? "收起" : lang === "ru" ? "Свернуть" : lang === "de" ? "Zuklappen" : lang === "it" ? "Comprimi" : lang === "nl" ? "Inklappen" : "Collapse";

  if (collapsible && !sectionOpen) {
    return (
      <section id="member-reviews-section">
        <button
          type="button"
          onClick={() => {
            setSectionOpen(true);
            trackVipEvent({ event_name: "reviews_view", category: "reviews", label: "expand" });
          }}
          aria-expanded={false}
          className="group flex w-full flex-wrap items-center justify-between gap-3 rounded-[28px] border border-white/[0.09] bg-white/[0.03] px-5 py-4 text-left backdrop-blur-2xl transition hover:border-amber-300/30 hover:bg-white/[0.05] sm:px-6"
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-amber-300/35 bg-gradient-to-br from-amber-300/25 via-rose-400/20 to-orange-500/20 shadow-[0_0_20px_-6px_rgba(251,191,36,0.55)]">
              <Sparkles className="h-5 w-5 text-amber-200 drop-shadow-[0_0_8px_rgba(251,191,36,0.6)]" />
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold tracking-tight text-white sm:text-base">
                {c.title}
              </h2>
              {stats.count > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/25 bg-amber-300/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-200">
                  {stats.average.toFixed(1)} · {stats.count}
                </span>
              )}
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-white transition group-hover:border-white/25 group-hover:bg-white/[0.12]">
            <span>{openLabel}</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </span>
        </button>
      </section>
    );
  }

  return (
    <section
      id="member-reviews-section"
      className="relative overflow-hidden rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-5 backdrop-blur-2xl sm:p-8"
    >
      {collapsible && (
        <div className="relative z-10 mb-3 flex justify-end">
          <button
            type="button"
            onClick={() => setSectionOpen(false)}
            aria-expanded={true}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-[#c5d9e8] transition hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
          >
            <span>{closeLabel}</span>
            <ChevronDown className="h-3.5 w-3.5 rotate-180" />
          </button>
        </div>
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-amber-300/[0.06] blur-3xl"
      />

      {/* Header */}
      <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-amber-300">
            <Sparkles className="h-3.5 w-3.5 text-amber-200" />
            <span>{c.badge}</span>
          </div>
          <h2 className="mt-2 text-xl font-semibold tracking-tight text-white sm:text-2xl">
            {c.title}
          </h2>

          {stats.count > 0 && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-amber-300/20 bg-amber-300/[0.08] px-3 py-1 text-xs">
              <span className="font-semibold text-amber-200">{stats.average.toFixed(1)}</span>
              <StarsRow rating={Math.round(stats.average)} />
              <span className="text-[#c5d9e8]">· {c.reviewsCount(stats.count)}</span>
            </div>
          )}
        </div>

        {canSubmit && !formOpen && (
          <button
            type="button"
            onClick={openComposer}
            className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 active:scale-[0.98] sm:w-auto"
          >
            {myReview ? (
              <>
                <Pencil className="h-3.5 w-3.5" />
                {c.editBtn}
              </>
            ) : (
              <>
                <MessageSquarePlus className="h-3.5 w-3.5" />
                {c.writeBtn}
              </>
            )}
          </button>
        )}
      </div>

      {/* Success flash */}
      {successMsg && !formOpen && (
        <div className="relative z-10 mt-4 flex items-center gap-2 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Composer */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="relative z-10 mt-5 space-y-4 rounded-2xl border border-white/12 bg-black/30 p-4 sm:p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white">{c.formTitle}</h3>
              <p className="mt-0.5 text-xs text-[#8e9bb5]">{c.formSub}</p>
            </div>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-full p-1 text-[#8e9bb5] transition hover:bg-white/10 hover:text-white"
              aria-label={c.cancelBtn}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Star picker */}
          <div>
            <p className="text-[11px] font-medium text-[#a8bcd6]">{c.ratingLabel}</p>
            <div className="mt-1.5 flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  aria-label={`${n}/5`}
                  className="rounded-xl border border-white/10 bg-white/[0.04] p-2 transition hover:border-amber-300/40 hover:bg-amber-300/10 active:scale-95"
                >
                  <Star
                    className={`h-5 w-5 ${
                      n <= rating ? "fill-amber-300 text-amber-300" : "text-white/25"
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <input
            required
            minLength={2}
            maxLength={40}
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder={c.namePlaceholder}
            autoComplete="nickname"
            className="w-full rounded-xl border border-white/12 bg-black/30 px-3.5 py-2.5 text-[16px] text-white outline-none placeholder:text-[#6e7e99] focus:border-amber-300/60 sm:text-sm"
          />

          <div className="space-y-1">
            <textarea
              required
              minLength={8}
              maxLength={600}
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={c.commentPlaceholder}
              className="w-full resize-none rounded-xl border border-white/12 bg-black/30 px-3.5 py-2.5 text-[16px] text-white outline-none placeholder:text-[#6e7e99] focus:border-amber-300/60 sm:text-sm"
            />
            <p className="text-right text-[10px] text-[#6e7e99]">{comment.length}/600</p>
          </div>

          {/* Photo or short video upload */}
          <div className="space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              accept={ALLOWED_REVIEW_MEDIA_ACCEPT}
              onChange={handlePhotoChange}
              className="hidden"
            />
            {photoUrl ? (
              <div className="relative inline-block max-w-full overflow-hidden rounded-2xl border border-white/15 bg-black/40">
                {mediaType === "video" ? (
                  <video
                    src={photoUrl}
                    controls
                    playsInline
                    muted
                    preload="metadata"
                    className="max-h-56 w-auto max-w-full rounded-2xl bg-black"
                  />
                ) : (
                  <img
                    src={photoUrl}
                    alt="Interface preview"
                    className="max-h-48 w-auto max-w-full rounded-2xl object-cover"
                  />
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPhotoPath(null);
                    setPhotoUrl(null);
                    setMediaType(null);
                  }}
                  title={c.photoRemove}
                  className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-white transition hover:bg-rose-500"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-4 text-xs font-medium text-[#c5d9e8] transition hover:border-amber-300/45 hover:bg-amber-300/[0.05] hover:text-white disabled:opacity-70"
              >
                {uploadingPhoto ? (
                  <>
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
                      <span>
                        {c.photoUploading} {uploadProgress > 0 ? `${uploadProgress}%` : ""}
                      </span>
                    </div>
                    <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-300 to-fuchsia-300 transition-[width] duration-200"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </>
                ) : (
                  <div className="flex items-center gap-2">
                    <Camera className="h-4 w-4 text-amber-300" />
                    <Film className="h-4 w-4 text-[#7dede5]" />
                    <span>{c.photoLabel}</span>
                  </div>
                )}
              </button>
            )}
            <p className="text-[11px] text-[#6e7e99]">{c.photoHint}</p>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{error}</p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={busy || uploadingPhoto}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 active:scale-[0.98] disabled:opacity-50"
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {busy ? c.submitting : c.submitBtn}
              </button>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-full px-4 py-2.5 text-xs font-medium text-[#8e9bb5] transition hover:text-white"
              >
                {c.cancelBtn}
              </button>
            </div>
            {myReview && (
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDeleteMine()}
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/25 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
              >
                {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                {c.deleteBtn}
              </button>
            )}
          </div>
        </form>
      )}

      {/* Member's own pending / rejected review preview */}
      {showOwnPendingCard && myReview && !formOpen && (
        <div className="relative z-10 mt-5 rounded-2xl border border-amber-300/25 bg-amber-300/[0.06] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <StarsRow rating={myReview.rating} />
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                  myReview.status === "pending"
                    ? "bg-amber-300/20 text-amber-200"
                    : "bg-rose-400/20 text-rose-200"
                }`}
              >
                <Clock className="h-3 w-3" />
                {myReview.status === "pending" ? c.pendingBadge : c.rejectedBadge}
              </span>
            </div>
            <span className="text-[11px] text-[#8e9bb5]">{myReview.author_name}</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-white/90">{myReview.comment}</p>
          {myReview.photo_url && (
            <div className="mt-3">
              {(myReview.media_type || getReviewMediaType(myReview.photo_url)) === "video" ? (
                <video
                  src={myReview.photo_url}
                  controls
                  playsInline
                  preload="metadata"
                  className="max-h-48 w-auto max-w-full rounded-xl border border-white/10 bg-black"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setLightbox({ url: myReview.photo_url as string, type: "image" })}
                  className="block overflow-hidden rounded-xl border border-white/10"
                >
                  <img
                    src={myReview.photo_url}
                    alt="Your interface"
                    className="max-h-36 w-auto rounded-xl object-cover transition hover:opacity-90"
                  />
                </button>
              )}
            </div>
          )}
          <p className="mt-2.5 text-[11px] text-[#a8bcd6]">
            {myReview.status === "pending" ? c.pendingNote : c.rejectedNote}
          </p>
        </div>
      )}

      {/* Approved reviews grid */}
      <div className="relative z-10 mt-6">
        {reviews.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-5 py-8 text-center">
            <ImageIcon className="mx-auto h-7 w-7 text-amber-300/70" />
            <p className="mt-3 text-sm font-semibold text-white">{c.emptyTitle}</p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#8e9bb5]">
              {c.emptySub}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {reviews.map((rev) => (
              <article
                key={rev.id}
                className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 transition hover:border-white/[0.15]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <StarsRow rating={rev.rating} />
                    <div className="flex items-center gap-1.5">
                      {rev.featured && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-300/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                          <Sparkles className="h-2.5 w-2.5" />
                          {c.featuredBadge}
                        </span>
                      )}
                      {rev.is_mine && (
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/80">
                          {c.mineBadge}
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="mt-3 whitespace-pre-line text-xs leading-relaxed text-[#dbe7f5] sm:text-[13px]">
                    “{rev.comment}”
                  </p>

                  {rev.photo_url && (
                    (rev.media_type || getReviewMediaType(rev.photo_url)) === "video" ? (
                      <div className="relative mt-3 overflow-hidden rounded-xl border border-white/10 bg-black">
                        <video
                          src={rev.photo_url}
                          controls
                          playsInline
                          preload="metadata"
                          className="aspect-[16/10] w-full bg-black object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setLightbox({ url: rev.photo_url as string, type: "video" })}
                          aria-label="Fullscreen"
                          className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/65 text-white/90 transition hover:bg-black/90"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setLightbox({ url: rev.photo_url as string, type: "image" })}
                        className="group mt-3 block w-full overflow-hidden rounded-xl border border-white/10 bg-black/40"
                      >
                        <img
                          src={rev.photo_url}
                          alt={rev.author_name}
                          loading="lazy"
                          className="aspect-[16/10] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                        />
                      </button>
                    )
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">{rev.author_name}</p>
                    <p className="inline-flex items-center gap-1 text-[10px] text-[#7dede5]">
                      <ShieldCheck className="h-3 w-3 shrink-0" />
                      <span className="truncate">{rev.platform}</span>
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] text-[#6e7e99]">
                    {formatReviewDate(rev.created_at, lang)}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Fullscreen media lightbox (photo or video) */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="Close"
            className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white transition hover:bg-white/15"
          >
            <X className="h-5 w-5" />
          </button>
          {lightbox.type === "video" ? (
            <video
              src={lightbox.url}
              controls
              autoPlay
              playsInline
              onClick={(e) => e.stopPropagation()}
              className="max-h-[88vh] max-w-[94vw] rounded-2xl border border-white/15 bg-black shadow-2xl"
            />
          ) : (
            <img
              src={lightbox.url}
              alt="Interface ApazPlayer"
              onClick={(e) => e.stopPropagation()}
              className="max-h-[88vh] max-w-[94vw] rounded-2xl border border-white/15 object-contain shadow-2xl"
            />
          )}
        </div>
      )}
    </section>
  );
}
