export type UserRole = "super_admin" | "reseller" | "sub_reseller";

export type DevicePlatform =
  | "windows"
  | "macos"
  | "linux"
  | "android"
  | "android_tv"
  | "ps5"
  | "tizen"
  | "webos"
  | "ios"
  | "unknown";

export type LicenseStatus =
  | "trial"
  | "active_1y"
  | "active_lifetime"
  | "expired"
  | "banned";

export type DeviceLiveState =
  | "idle"
  | "browsing"
  | "playing_live"
  | "playing_vod"
  | "playing_series";

export type DeviceActiveSourceType = "xtream" | "m3u" | "portal";

export interface ProfileRow {
  id: string;
  email: string;
  display_name: string;
  role: UserRole;
  parent_id: string | null;
  credits_balance: number;
  is_suspended: boolean;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface PricingPlanRow {
  id: string;
  code: string;
  kind: "b2c_1y" | "b2c_lifetime" | "b2b_credits";
  label: string;
  description: string;
  price_cents: number;
  currency: "EUR" | "USD";
  credits_granted: number;
  sort_order: number;
  active: boolean;
}

export interface DeviceRow {
  id: string;
  app_id: string;
  mac_address: string;
  member_code?: string | null;
  device_key_hash: string;
  device_key_enc: string;
  device_key_iv: string;
  device_key_tag: string;
  hardware_fingerprint_hash: string | null;
  platform: DevicePlatform;
  app_version: string;
  status: LicenseStatus;
  trial_starts_at: string;
  trial_ends_at: string;
  license_activated_at: string | null;
  license_expires_at: string | null;
  managed_by_reseller_id: string | null;
  note: string;
  contact_email?: string | null;
  contact_name?: string | null;
  contact_phone?: string | null;
  contact_updated_at?: string | null;
  transfer_count: number;
  last_transfer_at: string | null;
  playlists_version: number;
  country_code: string | null;
  city: string | null;
  latitude?: number | null;
  longitude?: number | null;
  device_model: string | null;
  handshake_count: number;
  local_sources_count: number;
  local_xtream_count: number;
  local_m3u_count: number;
  last_ip: string | null;
  last_seen_at: string;
  last_heartbeat_at?: string | null;
  live_state?: DeviceLiveState | null;
  active_source_type?: DeviceActiveSourceType | null;
  active_playlist_id?: string | null;
  active_playlist_name?: string | null;
  live_session_started_at?: string | null;
  last_browsing_at?: string | null;
  last_live_at?: string | null;
  last_vod_at?: string | null;
  last_series_at?: string | null;
  last_playback_at?: string | null;
  last_playback_source_type?: DeviceActiveSourceType | null;
  created_at: string;
  updated_at: string;
}

export interface DeviceActivityHistoryRow {
  id: string;
  device_id: string;
  live_state: DeviceLiveState;
  source_type: DeviceActiveSourceType | null;
  playlist_name: string | null;
  started_at: string;
  ended_at: string;
}

export interface PlaylistPayloadM3U {
  type: "m3u";
  url: string;
}

export interface PlaylistPayloadXtream {
  type: "xtream";
  server: string;
  username: string;
  password: string;
}

export type PlaylistPayload = PlaylistPayloadM3U | PlaylistPayloadXtream;

export interface DevicePlaylistRow {
  id: string;
  device_id: string;
  name: string;
  type: "m3u" | "xtream";
  payload_enc: string;
  payload_iv: string;
  payload_tag: string;
  host_preview: string;
  pin_hash: string | null;
  is_locked_by_reseller: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface LicenseCertificatePayload {
  app_id: string;
  device_id: string;
  mac_address: string;
  status: LicenseStatus;
  usable: boolean;
  days_remaining: number | null;
  trial_ends_at: string;
  license_expires_at: string | null;
  server_time: string;
  grace_until: string;
  playlists_version: number;
}

export interface SignedLicenseCertificate {
  payload: LicenseCertificatePayload;
  signature_b64: string;
  alg: "Ed25519";
}
