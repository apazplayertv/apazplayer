# Spécification API Appareils — ApazPlayer (Windows, Android TV, PS5, Tizen, webOS)

Ce contrat unifié permet à toutes les plateformes ApazPlayer de gérer l'essai gratuit de 30 jours, l'activation par MAC + Device Key, la vérification hors-ligne Ed25519 et la synchronisation des playlists distantes.

## 1. Enregistrement & Vérification de licence

`POST https://<panel>/api/v1/device/handshake`

### Requête JSON
```json
{
  "app_id": "apazplayer",
  "hardware_fingerprint": "<sha256-identifiant-materiel-stable>",
  "platform": "android_tv",
  "app_version": "0.8.5",
  "local_sources_count": 1,
  "local_xtream_count": 1,
  "local_m3u_count": 0
}
```
*(Les champs `local_sources_count`, `local_xtream_count` et `local_m3u_count` sont optionnels et strictement numériques : aucune URL ni identifiant n'est transmis au serveur.)*

**Empreinte matérielle recommandée par plateforme :**
- **Windows** : `SHA-256(MachineGuid + CSProductUUID)`
- **macOS** : `SHA-256(IOPlatformUUID)`
- **Android / Android TV** : `SHA-256(ANDROID_ID + Widevine MediaDrm DEVICE_UNIQUE_ID)`
- **PS5** : `SHA-256(console_id_ou_uuid_persistant_data)`
- **Tizen / webOS** : `SHA-256(DUID / nduid)`

### Réponse `200 OK`
```json
{
  "mac_address": "A2:7F:2C:91:0B:E3",
  "device_key": "482917",
  "device_token": "<jwt-hmac-24h>",
  "portal_url": "https://panel.apazplayer.com/portal",
  "qr_url": "https://panel.apazplayer.com/portal?mac=A2%3A7F%3A2C%3A91%3A0B%3AE3&key=482917",
  "certificate": {
    "alg": "Ed25519",
    "signature_b64": "...",
    "payload": {
      "app_id": "apazplayer",
      "device_id": "uuid",
      "mac_address": "A2:7F:2C:91:0B:E3",
      "status": "trial",
      "usable": true,
      "days_remaining": 30,
      "trial_ends_at": "2027-01-14T22:00:00.000Z",
      "license_expires_at": null,
      "server_time": "2026-12-15T22:00:00.000Z",
      "grace_until": "2026-12-18T22:00:00.000Z",
      "playlists_version": 1
    }
  }
}
```

### Vérification hors-ligne (Grâce 72h)
1. Sérialisez `certificate.payload` en JSON canonique (clés triées alphabétiquement, sans espaces).
2. Vérifiez `signature_b64` avec votre clé publique **Ed25519** embarquée dans le binaire.
3. Sauvegardez le certificat validé dans le stockage local sécurisé.
4. Si le serveur est temporairement injoignable, l'application reste utilisable tant que `now < grace_until` et `payload.usable == true`.

## 2. Synchronisation des Playlists distantes

`GET https://<panel>/api/v1/device/playlists`

**En-tête d'authentification :**
`Authorization: Bearer <device_token>` *(ou `X-Device-Mac` + `X-Device-Key`)*

### Réponse `200 OK`
```json
{
  "mac_address": "A2:7F:2C:91:0B:E3",
  "playlists_version": 3,
  "playlists": [
    {
      "id": "uuid",
      "name": "Salon Principal",
      "type": "xtream",
      "server": "http://serveur.example:8080",
      "username": "user",
      "password": "secret",
      "has_pin": false,
      "is_locked_by_reseller": false
    }
  ]
}
```

- Retourne `402 Payment Required` si la licence est expirée ou bannie.
- Ne relancez l'import que si `certificate.payload.playlists_version` a augmenté !
