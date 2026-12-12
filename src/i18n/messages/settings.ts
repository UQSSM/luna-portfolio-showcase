import { defineMessages } from '..'

export const settingsMessages = defineMessages({
  preferences: {
    'zh-CN': '偏好设置', en: 'Preferences', ja: '環境設定', ko: '환경설정', 'zh-TW': '偏好設定', es: 'Preferencias', fr: 'Préférences', de: 'Einstellungen',
  },
  title: {
    'zh-CN': '设置', en: 'Settings', ja: '設定', ko: '설정', 'zh-TW': '設定', es: 'Ajustes', fr: 'Réglages', de: 'Einstellungen',
  },
  intro: {
    'zh-CN': '按自己的节奏安排放松时间。', en: 'Make Luna fit the way you wind down.', ja: '自分に合ったリラックス習慣に Luna を合わせましょう。', ko: '나의 휴식 방식에 맞게 Luna를 설정하세요.', 'zh-TW': '按自己的節奏安排放鬆時間。', es: 'Adapta Luna a tu manera de relajarte.', fr: 'Adaptez Luna à votre façon de vous détendre.', de: 'Passe Luna an deine Abendroutine an.',
  },
  audioTitle: {
    'zh-CN': '声音播放', en: 'Sound playback', ja: 'サウンド再生', ko: '사운드 재생', 'zh-TW': '聲音播放', es: 'Reproducción de sonidos', fr: 'Lecture des sons', de: 'Klangwiedergabe',
  },
  fadeDuration: {
    'zh-CN': '渐弱时长', en: 'Fade-out duration', ja: 'フェードアウトの長さ', ko: '페이드아웃 시간', 'zh-TW': '漸弱時長', es: 'Duración del desvanecimiento', fr: 'Durée du fondu sonore', de: 'Dauer des Ausblendens',
  },
  fadeHint: {
    'zh-CN': '睡眠定时器结束或选择渐弱停止时，声音会在这段时间内逐渐降低。', en: 'Sounds fade over this time when the sleep timer ends or you choose to fade out.', ja: 'スリープタイマーが終了したときやフェードアウトを選んだとき、この時間をかけて音が小さくなります。', ko: '수면 타이머가 끝나거나 페이드아웃을 선택하면 이 시간에 걸쳐 소리가 서서히 줄어들어요.', 'zh-TW': '睡眠計時器結束或選擇漸弱停止時，聲音會在這段時間內逐漸降低。', es: 'El sonido baja poco a poco durante este tiempo al finalizar el temporizador de sueño o al elegir un desvanecimiento.', fr: 'Le son baisse progressivement pendant cette durée à la fin de la minuterie de sommeil ou si vous choisissez un fondu.', de: 'Der Klang wird über diesen Zeitraum leiser, wenn der Einschlaftimer abläuft oder du das Ausblenden wählst.',
  },
  audioSaveError: {
    'zh-CN': 'Luna 未能保存声音设置，请稍后重试。', en: 'Luna could not save your audio preferences. Try again in a moment.', ja: '再生設定を保存できませんでした。少し待ってからお試しください。', ko: 'Luna가 사운드 설정을 저장하지 못했어요. 잠시 후 다시 시도하세요.', 'zh-TW': 'Luna 未能儲存聲音設定，請稍後再試。', es: 'Luna no pudo guardar tus preferencias de sonido. Inténtalo de nuevo en un momento.', fr: 'Luna n’a pas pu enregistrer vos réglages audio. Réessayez dans un instant.', de: 'Luna konnte deine Audioeinstellungen nicht speichern. Versuche es gleich noch einmal.',
  },
  schedule: {
    'zh-CN': '提醒计划', en: 'Reminder schedule', ja: 'リマインダーの予定', ko: '알림 일정', 'zh-TW': '提醒排程', es: 'Horario de recordatorios', fr: 'Planning des rappels', de: 'Erinnerungsplan',
  },
  scheduleHint: {
    'zh-CN': '轻轻提醒你留一点时间给自己。', en: 'A gentle nudge to make a little time for yourself.', ja: '自分のための時間を取れるよう、そっとお知らせします。', ko: '나를 위한 시간을 챙길 수 있도록 부드럽게 알려드려요.', 'zh-TW': '輕輕提醒你留一點時間給自己。', es: 'Un aviso amable para que te dediques un momento.', fr: 'Un rappel discret pour prendre un moment pour vous.', de: 'Eine sanfte Erinnerung, dir etwas Zeit für dich zu nehmen.',
  },
  enableReminders: {
    'zh-CN': '开启提醒', en: 'Enable reminders', ja: 'リマインダーを有効にする', ko: '알림 켜기', 'zh-TW': '啟用提醒', es: 'Activar recordatorios', fr: 'Activer les rappels', de: 'Erinnerungen aktivieren',
  },
  frequency: {
    'zh-CN': '每天最多提醒一次。', en: 'One reminder at most each day.', ja: 'リマインダーは 1 日 1 回までです。', ko: '알림은 하루에 한 번만 보내요.', 'zh-TW': '每天最多提醒一次。', es: 'Un recordatorio como máximo al día.', fr: 'Un rappel par jour au maximum.', de: 'Höchstens eine Erinnerung pro Tag.',
  },
  reminderTime: {
    'zh-CN': '提醒时间', en: 'Reminder time', ja: 'リマインダーの時刻', ko: '알림 시간', 'zh-TW': '提醒時間', es: 'Hora del recordatorio', fr: 'Heure du rappel', de: 'Uhrzeit der Erinnerung',
  },
  timeHint: {
    'zh-CN': '按此设备的本地时间提醒。', en: 'Uses the local time on this device.', ja: 'この端末の現地時刻を使います。', ko: '이 기기의 현지 시간을 기준으로 해요.', 'zh-TW': '按此裝置的本機時間提醒。', es: 'Se usa la hora local del dispositivo.', fr: 'Utilise l’heure locale de cet appareil.', de: 'Verwendet die Ortszeit dieses Geräts.',
  },
  reminderDays: {
    'zh-CN': '提醒日期', en: 'Reminder days', ja: 'リマインダーの曜日', ko: '알림 요일', 'zh-TW': '提醒日期', es: 'Días de recordatorio', fr: 'Jours de rappel', de: 'Erinnerungstage',
  },
  weekdays: {
    'zh-CN': '工作日', en: 'Weekdays', ja: '平日', ko: '평일', 'zh-TW': '平日', es: 'Entre semana', fr: 'En semaine', de: 'Wochentage',
  },
  weekdaysHint: {
    'zh-CN': '周一至周五', en: 'Mon–Fri', ja: '月〜金', ko: '월~금', 'zh-TW': '週一至週五', es: 'lun.–vie.', fr: 'lun.–ven.', de: 'Mo–Fr',
  },
  weekends: {
    'zh-CN': '周末', en: 'Weekends', ja: '週末', ko: '주말', 'zh-TW': '週末', es: 'Fin de semana', fr: 'Week-end', de: 'Wochenende',
  },
  weekendsHint: {
    'zh-CN': '周六和周日', en: 'Sat–Sun', ja: '土・日', ko: '토~일', 'zh-TW': '週六和週日', es: 'sáb.–dom.', fr: 'sam.–dim.', de: 'Sa–So',
  },
  selectDaysHint: {
    'zh-CN': '选择至少一组日期后即可接收提醒。', en: 'Choose at least one group to receive reminders.', ja: '通知を受け取るには、平日または週末を選んでください。', ko: '알림을 받으려면 평일이나 주말을 선택하세요.', 'zh-TW': '至少選擇一組日期後即可接收提醒。', es: 'Elige al menos un grupo de días para recibir recordatorios.', fr: 'Choisissez au moins un groupe de jours pour recevoir des rappels.', de: 'Wähle mindestens eine Gruppe aus, um Erinnerungen zu erhalten.',
  },
  pauseReminders: {
    'zh-CN': '暂停提醒', en: 'Pause reminders', ja: 'リマインダーを一時停止', ko: '알림 일시 중지', 'zh-TW': '暫停提醒', es: 'Pausar recordatorios', fr: 'Suspendre les rappels', de: 'Erinnerungen pausieren',
  },
  pauseHint: {
    'zh-CN': '保留计划，暂时不再提醒。', en: 'Keep the schedule and take a break from reminders.', ja: '予定を保存したまま、リマインダーを止めます。', ko: '일정은 유지하고 알림만 잠시 멈춰요.', 'zh-TW': '保留排程，暫時不再提醒。', es: 'Conserva el horario y descansa de los recordatorios.', fr: 'Conservez le planning et mettez les rappels en pause.', de: 'Behalte den Zeitplan bei und setze die Erinnerungen vorübergehend aus.',
  },
  silentMode: {
    'zh-CN': '静音模式', en: 'Silent mode', ja: 'サイレントモード', ko: '무음 모드', 'zh-TW': '靜音模式', es: 'Modo silencioso', fr: 'Mode silencieux', de: 'Lautloser Modus',
  },
  silentHint: {
    'zh-CN': '只在 Luna 内显示提醒。', en: 'Show a quiet message inside Luna.', ja: 'Luna の中だけに通知を表示します。', ko: 'Luna 안에서만 알림을 표시해요.', 'zh-TW': '只在 Luna 內顯示提醒。', es: 'Muestra un aviso discreto dentro de Luna.', fr: 'Affiche un message discret dans Luna.', de: 'Zeigt einen dezenten Hinweis innerhalb von Luna.',
  },
  notifications: {
    'zh-CN': '浏览器通知', en: 'Browser notifications', ja: 'ブラウザー通知', ko: '브라우저 알림', 'zh-TW': '瀏覽器通知', es: 'Notificaciones del navegador', fr: 'Notifications du navigateur', de: 'Browser-Benachrichtigungen',
  },
  permissionDefault: {
    'zh-CN': '可申请授权', en: 'Permission available', ja: '許可をリクエストできます', ko: '권한 요청 가능', 'zh-TW': '可申請授權', es: 'Permiso disponible', fr: 'Autorisation possible', de: 'Freigabe möglich',
  },
  permissionGranted: {
    'zh-CN': '已允许', en: 'Allowed', ja: '許可済み', ko: '허용됨', 'zh-TW': '已允許', es: 'Permitidas', fr: 'Autorisées', de: 'Erlaubt',
  },
  permissionDenied: {
    'zh-CN': '浏览器已阻止', en: 'Blocked by your browser', ja: 'ブラウザーでブロック中', ko: '브라우저에서 차단됨', 'zh-TW': '瀏覽器已封鎖', es: 'Bloqueadas por el navegador', fr: 'Bloquées par votre navigateur', de: 'Vom Browser blockiert',
  },
  permissionUnsupported: {
    'zh-CN': '此浏览器不支持', en: 'Unavailable in this browser', ja: 'このブラウザーでは利用できません', ko: '이 브라우저에서는 지원하지 않음', 'zh-TW': '此瀏覽器不支援', es: 'No disponibles en este navegador', fr: 'Indisponibles dans ce navigateur', de: 'In diesem Browser nicht verfügbar',
  },
  notificationLimits: {
    'zh-CN': '打开 Luna 时可以接收提醒。页面在后台时，浏览器可能会延迟通知。关闭应用后，提醒会停止。未授权浏览器通知时，提醒会显示在 Luna 内。', en: 'Luna can remind you while the app is open. Browsers may delay messages in background tabs, and reminders stop when you close the app. Without browser permission, messages appear inside Luna.', ja: 'Luna を開いている間に通知を受け取れます。バックグラウンドのタブでは遅れることがあり、アプリを閉じると止まります。ブラウザー通知が許可されていない場合は Luna の中に表示されます。', ko: 'Luna가 열려 있을 때 알림을 받을 수 있어요. 백그라운드 탭에서는 알림이 늦어질 수 있으며, 앱을 닫으면 중단됩니다. 브라우저 알림을 허용하지 않으면 Luna 안에 표시돼요.', 'zh-TW': '開啟 Luna 時可以接收提醒。頁面在背景時，瀏覽器可能會延遲通知。關閉應用程式後，提醒會停止。未授權瀏覽器通知時，提醒會顯示在 Luna 內。', es: 'Luna puede enviarte recordatorios mientras la aplicación está abierta. El navegador puede retrasarlos en segundo plano. Al cerrar la aplicación, dejan de enviarse. Sin el permiso del navegador, los avisos aparecen dentro de Luna.', fr: 'Luna vous envoie des rappels lorsque l’application est ouverte. Le navigateur peut les retarder en arrière-plan. Les rappels s’arrêtent à la fermeture de l’application. Sans l’autorisation du navigateur, ils s’affichent dans Luna.', de: 'Luna kann dich erinnern, solange die App geöffnet ist. Im Hintergrund kann der Browser Benachrichtigungen verzögern. Beim Schließen der App enden die Erinnerungen. Ohne Browser-Freigabe erscheinen sie in Luna.',
  },
  demoNotifications: {
    'zh-CN': '演示设置仅在本次演示中有效。演示期间会暂停提醒和授权请求。', en: 'Demo preferences are temporary. Reminders and permission requests are paused during the demo.', ja: 'デモでの設定は一時的です。デモ中はリマインダーと許可リクエストが停止します。', ko: '데모의 설정은 임시로만 적용돼요. 데모에서는 알림과 권한 요청이 일시 중지됩니다.', 'zh-TW': '示範設定僅在本次示範中有效。示範期間會暫停提醒和授權請求。', es: 'Las preferencias de la demo son temporales. Los recordatorios y las solicitudes de permisos se suspenden durante la demo.', fr: 'Les préférences de la démo sont temporaires. Les rappels et les demandes d’autorisation sont suspendus pendant la démo.', de: 'Demo-Einstellungen sind vorübergehend. In der Demo sind Erinnerungen und Berechtigungsanfragen pausiert.',
  },
  changePermission: {
    'zh-CN': '可以在浏览器的此网站设置中更改权限。', en: 'Use your browser’s site settings to change this permission.', ja: 'ブラウザーのサイト設定から許可を変更できます。', ko: '브라우저의 사이트 설정에서 이 권한을 변경할 수 있어요.', 'zh-TW': '可以在瀏覽器的此網站設定中變更權限。', es: 'Puedes cambiar el permiso en la configuración del sitio en el navegador.', fr: 'Modifiez cette autorisation dans les paramètres du site de votre navigateur.', de: 'Ändere die Freigabe in den Website-Einstellungen deines Browsers.',
  },
  waitingPermission: {
    'zh-CN': '正在等待授权…', en: 'Waiting for permission…', ja: '許可を待っています…', ko: '권한 응답 대기 중…', 'zh-TW': '正在等待授權…', es: 'Esperando el permiso…', fr: 'En attente d’autorisation…', de: 'Berechtigungsanfrage läuft…',
  },
  allowNotifications: {
    'zh-CN': '允许浏览器通知', en: 'Allow browser notifications', ja: 'ブラウザー通知を許可', ko: '브라우저 알림 허용', 'zh-TW': '允許瀏覽器通知', es: 'Permitir notificaciones del navegador', fr: 'Autoriser les notifications du navigateur', de: 'Browser-Benachrichtigungen erlauben',
  },
  reminderSaveError: {
    'zh-CN': 'Luna 未能保存提醒设置，请稍后重试。', en: 'Luna could not save your reminder preferences. Try again in a moment.', ja: 'リマインダーの設定を保存できませんでした。少し待ってからお試しください。', ko: 'Luna가 알림 설정을 저장하지 못했어요. 잠시 후 다시 시도하세요.', 'zh-TW': 'Luna 未能儲存提醒設定，請稍後再試。', es: 'Luna no pudo guardar tus preferencias de recordatorios. Inténtalo de nuevo en un momento.', fr: 'Luna n’a pas pu enregistrer vos réglages de rappel. Réessayez dans un instant.', de: 'Luna konnte deine Erinnerungseinstellungen nicht speichern. Versuche es gleich noch einmal.',
  },
  permissionError: {
    'zh-CN': '浏览器无法请求通知权限。你仍可在 Luna 内接收提醒。', en: 'Your browser could not request notification permission. In-app reminders are still available.', ja: 'ブラウザーで通知の許可をリクエストできませんでした。Luna 内のリマインダーは利用できます。', ko: '브라우저에서 알림 권한을 요청할 수 없었어요. Luna 안에서 알림을 받을 수 있어요.', 'zh-TW': '瀏覽器無法要求通知權限。你仍可在 Luna 內接收提醒。', es: 'El navegador no pudo solicitar permiso para las notificaciones. Los avisos siguen disponibles dentro de Luna.', fr: 'Votre navigateur n’a pas pu demander l’autorisation. Les rappels restent disponibles dans Luna.', de: 'Dein Browser konnte die Benachrichtigungsfreigabe nicht anfordern. Hinweise in Luna bleiben verfügbar.',
  },
  demoTitle: {
    'zh-CN': '演示模式', en: 'Demo mode', ja: 'デモモード', ko: '데모 모드', 'zh-TW': '示範模式', es: 'Modo de demostración', fr: 'Mode démo', de: 'Demo-Modus',
  },
  demoHint: {
    'zh-CN': '通过两周的晨间记录和放松练习示例体验 Luna。', en: 'Explore Luna with two weeks of sample check-ins and wind-downs.', ja: '2 週間分の振り返りとリラックスのサンプルで Luna を体験できます。', ko: '2주간의 수면 기록과 휴식 예시로 Luna를 살펴보세요.', 'zh-TW': '透過兩週的晨間記錄和放鬆練習範例體驗 Luna。', es: 'Explora Luna con dos semanas de registros y sesiones de descanso de ejemplo.', fr: 'Découvrez Luna avec deux semaines de notes et de séances de détente d’exemple.', de: 'Entdecke Luna mit zwei Wochen Beispieldaten für Einträge und Entspannungsübungen.',
  },
  demoPersonalHint: {
    'zh-CN': '你目前正在使用正式模式。如需了解 Luna 的完整功能，可以随时进入演示模式。演示数据不会覆盖你的个人记录。',
    en: 'You are using Luna with your personal records. Explore the full app in Demo Mode whenever you like. Sample data stays separate from your records.',
    ja: '現在は個人用モードです。いつでもデモモードで Luna の全機能をお試しいただけます。サンプルデータは個人の記録と分けて扱われます。',
    ko: '현재 개인 모드를 사용 중이에요. 언제든지 데모 모드에서 Luna의 모든 기능을 살펴보세요. 예시 데이터는 개인 기록과 별도로 관리돼요.',
    'zh-TW': '你目前正在使用正式模式。如需了解 Luna 的完整功能，可以隨時進入示範模式。示範資料不會覆蓋你的個人紀錄。',
    es: 'Estás usando Luna con tus registros personales. Explora todas las funciones en el modo de demostración cuando quieras. Los datos de ejemplo se mantienen separados de tus registros.',
    fr: 'Vous utilisez Luna avec vos données personnelles. Découvrez toutes les fonctionnalités en mode démo quand vous le souhaitez. Les données d’exemple restent séparées de vos données.',
    de: 'Du nutzt Luna mit deinen persönlichen Einträgen. Im Demomodus kannst du jederzeit alle Funktionen ausprobieren. Die Beispieldaten bleiben von deinen Einträgen getrennt.',
  },
  returnPersonal: {
    'zh-CN': '返回个人数据', en: 'Return to personal data', ja: '個人データに戻る', ko: '개인 데이터로 돌아가기', 'zh-TW': '返回個人資料', es: 'Volver a mis datos', fr: 'Revenir à vos données', de: 'Zu deinen Daten zurück',
  },
  exploreDemo: {
    'zh-CN': '体验演示模式', en: 'Experience Demo', ja: 'デモを体験する', ko: '데모 체험하기', 'zh-TW': '體驗示範模式', es: 'Probar la demostración', fr: 'Essayer la démo', de: 'Demo ausprobieren',
  },
  privacyTitle: {
    'zh-CN': '隐私与数据', en: 'Privacy & data', ja: 'プライバシーとデータ', ko: '개인정보와 데이터', 'zh-TW': '隱私與資料', es: 'Privacidad y datos', fr: 'Confidentialité et données', de: 'Datenschutz und Daten',
  },
  privacyHint: {
    'zh-CN': '晨间记录、放松练习和偏好设置都保存在此浏览器中。', en: 'Your check-ins, sessions and preferences live in this browser.', ja: '振り返り、セッション、設定はこのブラウザーに保存されます。', ko: '수면 기록, 세션, 설정은 이 브라우저에 저장돼요.', 'zh-TW': '晨間記錄、放鬆練習和偏好設定都儲存在此瀏覽器中。', es: 'Tus registros, sesiones y preferencias se guardan en este navegador.', fr: 'Vos notes, séances et préférences sont conservées dans ce navigateur.', de: 'Deine Einträge, Übungen und Einstellungen bleiben in diesem Browser.',
  },
  manageData: {
    'zh-CN': '管理数据', en: 'Manage your data', ja: 'データを管理', ko: '내 데이터 관리', 'zh-TW': '管理資料', es: 'Gestionar tus datos', fr: 'Gérer vos données', de: 'Daten verwalten',
  },
})
