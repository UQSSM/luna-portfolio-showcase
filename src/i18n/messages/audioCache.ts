import { defineMessages } from '..'

export const audioCacheMessages = defineMessages({
  title: {
    en: 'Offline audio', 'zh-CN': '离线音频', 'zh-TW': '離線音訊', ja: 'オフライン音声',
    ko: '오프라인 오디오', es: 'Audio sin conexión', fr: 'Audio hors ligne', de: 'Offline-Audio',
  },
  count: {
    en: 'Recordings available offline: {count}', 'zh-CN': '可离线播放的录音：{count} 条',
    'zh-TW': '可離線播放的錄音：{count} 段', ja: 'オフラインで再生できる録音：{count} 件',
    ko: '오프라인 재생 가능 녹음: {count}개', es: 'Grabaciones disponibles sin conexión: {count}',
    fr: 'Enregistrements disponibles hors ligne : {count}', de: 'Offline verfügbare Aufnahmen: {count}',
  },
  clear: {
    en: 'Clear cached audio', 'zh-CN': '清除音频缓存', 'zh-TW': '清除音訊快取', ja: '音声キャッシュを消去',
    ko: '오디오 캐시 삭제', es: 'Borrar audio en caché', fr: 'Vider le cache audio', de: 'Audio-Cache leeren',
  },
  error: {
    en: 'The audio cache could not be accessed. Try again.', 'zh-CN': '无法访问音频缓存，请重试。',
    'zh-TW': '無法存取音訊快取，請重試。', ja: '音声キャッシュにアクセスできませんでした。再試行してください。',
    ko: '오디오 캐시에 접근할 수 없습니다. 다시 시도하세요.', es: 'No se pudo acceder a la caché de audio. Inténtalo de nuevo.',
    fr: 'Le cache audio est inaccessible. Réessaie.', de: 'Der Audio-Cache ist nicht verfügbar. Versuche es erneut.',
  },
})
