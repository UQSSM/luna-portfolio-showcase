import { defineMessages } from '..'

export const accountMessages = defineMessages({
  title: {
    'zh-CN': '账号与云端同步', en: 'Account & cloud sync', ja: 'アカウントとクラウド同期', ko: '계정 및 클라우드 동기화',
    'zh-TW': '帳號與雲端同步', es: 'Cuenta y sincronización', fr: 'Compte et synchronisation', de: 'Konto und Cloud-Synchronisierung',
  },
  guestDetails: {
    'zh-CN': '数据保存在当前设备。登录后可跨设备同步。',
    en: 'Your data stays on this device. Sign in to sync across devices.',
    ja: 'データはこの端末に保存されます。ログインすると複数の端末で同期できます。',
    ko: '데이터는 이 기기에 저장돼요. 로그인하면 여러 기기에서 동기화할 수 있어요.',
    'zh-TW': '資料儲存在目前的裝置。登入後可跨裝置同步。',
    es: 'Tus datos se guardan en este dispositivo. Inicia sesión para sincronizarlos entre dispositivos.',
    fr: 'Vos données sont conservées sur cet appareil. Connectez-vous pour les synchroniser entre vos appareils.',
    de: 'Deine Daten bleiben auf diesem Gerät. Melde dich an, um sie zwischen deinen Geräten zu synchronisieren.',
  },
  guestCopy: {
    'zh-CN': '此浏览器的访客记录会复制给第一个验证的账号。该账号再次登录时，可以合并尚未导入的新记录。',
    en: 'A copy of guest records goes to the first verified account in this browser. Signing in to that account again can merge new guest records.',
    ja: 'このブラウザーのゲスト記録は最初に認証したアカウントにコピーされます。同じアカウントに再度ログインすると新しい記録を統合できます。',
    ko: '이 브라우저의 게스트 기록은 처음 인증한 계정에 복사돼요. 같은 계정에 다시 로그인하면 새 기록을 병합할 수 있어요.',
    'zh-TW': '此瀏覽器的訪客紀錄會複製給第一個驗證的帳號。同一帳號再次登入時，可合併尚未匯入的新紀錄。',
    es: 'Los datos de invitado se copian a la primera cuenta verificada en este navegador. Al volver a esa cuenta, podrás combinar registros nuevos.',
    fr: 'Les données invité sont copiées vers le premier compte vérifié dans ce navigateur. Une nouvelle connexion à ce compte permet de fusionner les nouvelles données.',
    de: 'Gasteinträge werden in das erste bestätigte Konto dieses Browsers kopiert. Bei erneuter Anmeldung in diesem Konto werden neue Einträge übernommen.',
  },
  waiting: {
    'zh-CN': '等待重试', en: 'Waiting to retry', ja: '再試行待ち', ko: '다시 시도 대기 중',
    'zh-TW': '等待重試', es: 'En espera de reintento', fr: 'En attente d’un nouvel essai', de: 'Wartet auf neuen Versuch',
  },
  deleteAccount: {
    'zh-CN': '删除账号', en: 'Delete account', ja: 'アカウントを削除', ko: '계정 삭제',
    'zh-TW': '刪除帳號', es: 'Eliminar cuenta', fr: 'Supprimer le compte', de: 'Konto löschen',
  },
  guest: {
    'zh-CN': '访客模式', en: 'Guest mode', ja: 'ゲストモード', ko: '게스트 모드',
    'zh-TW': '訪客模式', es: 'Modo invitado', fr: 'Mode invité', de: 'Gastmodus',
  },
  connecting: {
    'zh-CN': '正在连接', en: 'Connecting', ja: '接続中', ko: '연결 중',
    'zh-TW': '正在連線', es: 'Conectando', fr: 'Connexion en cours', de: 'Verbindung wird hergestellt',
  },
  syncing: {
    'zh-CN': '正在同步', en: 'Syncing', ja: '同期中', ko: '동기화 중',
    'zh-TW': '正在同步', es: 'Sincronizando', fr: 'Synchronisation en cours', de: 'Synchronisierung läuft',
  },
  synced: {
    'zh-CN': '已同步', en: 'Synced', ja: '同期済み', ko: '동기화 완료',
    'zh-TW': '已同步', es: 'Sincronizado', fr: 'Synchronisé', de: 'Synchronisiert',
  },
  offline: {
    'zh-CN': '离线', en: 'Offline', ja: 'オフライン', ko: '오프라인',
    'zh-TW': '離線', es: 'Sin conexión', fr: 'Hors ligne', de: 'Offline',
  },
  error: {
    'zh-CN': '同步失败', en: 'Sync failed', ja: '同期に失敗しました', ko: '동기화 실패',
    'zh-TW': '同步失敗', es: 'Error de sincronización', fr: 'Échec de la synchronisation', de: 'Synchronisierung fehlgeschlagen',
  },
  signIn: {
    'zh-CN': '登录或创建账号', en: 'Sign in or create an account', ja: 'ログインまたはアカウント作成', ko: '로그인 또는 계정 만들기',
    'zh-TW': '登入或建立帳號', es: 'Iniciar sesión o crear una cuenta', fr: 'Se connecter ou créer un compte', de: 'Anmelden oder Konto erstellen',
  },
  email: {
    'zh-CN': '邮箱', en: 'Email address', ja: 'メールアドレス', ko: '이메일 주소',
    'zh-TW': '電子郵件', es: 'Correo electrónico', fr: 'Adresse e-mail', de: 'E-Mail-Adresse',
  },
  sendCode: {
    'zh-CN': '发送验证码', en: 'Send code', ja: '確認コードを送信', ko: '인증 코드 보내기',
    'zh-TW': '傳送驗證碼', es: 'Enviar código', fr: 'Envoyer le code', de: 'Code senden',
  },
  code: {
    'zh-CN': '验证码', en: 'Verification code', ja: '確認コード', ko: '인증 코드',
    'zh-TW': '驗證碼', es: 'Código de verificación', fr: 'Code de vérification', de: 'Bestätigungscode',
  },
  codeHint: {
    'zh-CN': '请输入邮件中的一次性验证码。', en: 'Enter the one-time code sent to your email.',
    ja: 'メールで届いたワンタイムコードを入力してください。', ko: '이메일로 받은 일회용 코드를 입력하세요.',
    'zh-TW': '請輸入電子郵件中的一次性驗證碼。', es: 'Introduce el código de un solo uso que recibiste por correo.',
    fr: 'Saisissez le code à usage unique reçu par e-mail.', de: 'Gib den Einmalcode aus der E-Mail ein.',
  },
  verifyCode: {
    'zh-CN': '验证并登录', en: 'Verify and sign in', ja: '確認してログイン', ko: '인증하고 로그인',
    'zh-TW': '驗證並登入', es: 'Verificar e iniciar sesión', fr: 'Vérifier et se connecter', de: 'Bestätigen und anmelden',
  },
  cancel: {
    'zh-CN': '取消', en: 'Cancel', ja: 'キャンセル', ko: '취소',
    'zh-TW': '取消', es: 'Cancelar', fr: 'Annuler', de: 'Abbrechen',
  },
  device: {
    'zh-CN': '当前设备', en: 'Current device', ja: '現在の端末', ko: '현재 기기',
    'zh-TW': '目前的裝置', es: 'Dispositivo actual', fr: 'Appareil actuel', de: 'Aktuelles Gerät',
  },
  thisBrowser: {
    'zh-CN': '此浏览器', en: 'This browser', ja: 'このブラウザー', ko: '이 브라우저',
    'zh-TW': '此瀏覽器', es: 'Este navegador', fr: 'Ce navigateur', de: 'Dieser Browser',
  },
  lastSync: {
    'zh-CN': '最近同步', en: 'Last sync', ja: '最終同期', ko: '마지막 동기화',
    'zh-TW': '上次同步', es: 'Última sincronización', fr: 'Dernière synchronisation', de: 'Letzte Synchronisierung',
  },
  neverSynced: {
    'zh-CN': '尚未同步', en: 'Not synced yet', ja: 'まだ同期していません', ko: '아직 동기화되지 않음',
    'zh-TW': '尚未同步', es: 'Aún sin sincronizar', fr: 'Pas encore synchronisé', de: 'Noch nicht synchronisiert',
  },
  syncNow: {
    'zh-CN': '立即同步', en: 'Sync now', ja: '今すぐ同期', ko: '지금 동기화',
    'zh-TW': '立即同步', es: 'Sincronizar ahora', fr: 'Synchroniser maintenant', de: 'Jetzt synchronisieren',
  },
  exportData: {
    'zh-CN': '导出数据', en: 'Export data', ja: 'データをエクスポート', ko: '데이터 내보내기',
    'zh-TW': '匯出資料', es: 'Exportar datos', fr: 'Exporter les données', de: 'Daten exportieren',
  },
  signOut: {
    'zh-CN': '退出登录', en: 'Sign out', ja: 'ログアウト', ko: '로그아웃',
    'zh-TW': '登出', es: 'Cerrar sesión', fr: 'Se déconnecter', de: 'Abmelden',
  },
  actionFailed: {
    'zh-CN': '操作未完成，请重试。', en: 'Couldn’t complete the request. Try again.', ja: '操作を完了できませんでした。もう一度お試しください。', ko: '요청을 완료하지 못했어요. 다시 시도하세요.',
    'zh-TW': '未能完成操作，請再試一次。', es: 'No se pudo completar la solicitud. Vuelve a intentarlo.', fr: 'Impossible de terminer la demande. Réessayez.', de: 'Die Anfrage konnte nicht abgeschlossen werden. Versuche es erneut.',
  },
  configPending: {
    'zh-CN': '云端同步尚待配置。你可以继续以访客身份使用 Luna。',
    en: 'Cloud sync needs setup. You can keep using Luna as a guest.',
    ja: 'クラウド同期には設定が必要です。Luna は引き続きゲストとして利用できます。',
    ko: '클라우드 동기화를 설정해야 해요. Luna는 게스트로 계속 사용할 수 있어요.',
    'zh-TW': '雲端同步尚需設定。你可以繼續以訪客身分使用 Luna。',
    es: 'Falta configurar la sincronización. Puedes seguir usando Luna como invitado.',
    fr: 'La synchronisation reste à configurer. Vous pouvez continuer à utiliser Luna en mode invité.',
    de: 'Die Cloud-Synchronisierung muss eingerichtet werden. Du kannst Luna weiterhin als Gast nutzen.',
  },
  retry: {
    'zh-CN': '重试', en: 'Retry', ja: '再試行', ko: '다시 시도',
    'zh-TW': '重試', es: 'Reintentar', fr: 'Réessayer', de: 'Erneut versuchen',
  },
  deleteIdentityHelp: {
    'zh-CN': '如需删除登录账号，请联系数据库管理员。', en: 'Contact the database administrator to delete your sign-in account.',
    ja: 'ログイン用アカウントの削除はデータベース管理者にご連絡ください。', ko: '로그인 계정을 삭제하려면 데이터베이스 관리자에게 문의하세요.',
    'zh-TW': '如需刪除登入帳號，請聯絡資料庫管理員。', es: 'Contacta con el administrador de la base de datos para eliminar tu cuenta de acceso.',
    fr: 'Contactez l’administrateur de la base de données pour supprimer votre compte de connexion.', de: 'Wende dich an die Datenbankadministration, um dein Anmeldekonto zu löschen.',
  },
  demoUnavailable: {
    'zh-CN': '退出演示模式后即可管理账号。', en: 'Exit Demo mode to manage your account.', ja: 'デモモードを終了するとアカウントを管理できます。', ko: '계정을 관리하려면 데모 모드를 종료하세요.',
    'zh-TW': '離開示範模式後即可管理帳號。', es: 'Sal del modo de demostración para gestionar tu cuenta.', fr: 'Quittez le mode démo pour gérer votre compte.', de: 'Verlasse den Demomodus, um dein Konto zu verwalten.',
  },
})

export const authFlowMessages = defineMessages({
  invalidEmail: {
    'zh-CN': '请输入可接收邮件的有效地址。', en: 'Enter a valid email address that can receive mail.',
    ja: 'メールを受信できる有効なアドレスを入力してください。', ko: '메일을 받을 수 있는 올바른 주소를 입력하세요.',
    'zh-TW': '請輸入可接收郵件的有效地址。', es: 'Introduce una dirección de correo válida que pueda recibir mensajes.',
    fr: 'Saisissez une adresse e-mail valide qui peut recevoir des messages.', de: 'Gib eine gültige E-Mail-Adresse ein, die Nachrichten empfangen kann.',
  },
  rateLimited: {
    'zh-CN': '请求过于频繁。请稍等再试。', en: 'Too many requests. Wait before trying again.',
    ja: 'リクエストが多すぎます。少し待ってからお試しください。', ko: '요청이 너무 많아요. 잠시 후 다시 시도하세요.',
    'zh-TW': '請求過於頻繁。請稍候再試。', es: 'Demasiadas solicitudes. Espera antes de volver a intentarlo.',
    fr: 'Trop de demandes. Patientez avant de réessayer.', de: 'Zu viele Anfragen. Warte kurz und versuche es erneut.',
  },
  sending: {
    'zh-CN': '正在发送验证码…', en: 'Sending code…', ja: '確認コードを送信中…', ko: '인증 코드 보내는 중…',
    'zh-TW': '正在傳送驗證碼…', es: 'Enviando código…', fr: 'Envoi du code…', de: 'Code wird gesendet…',
  },
  resend: {
    'zh-CN': '重新发送验证码', en: 'Resend code', ja: '確認コードを再送', ko: '인증 코드 다시 보내기',
    'zh-TW': '重新傳送驗證碼', es: 'Reenviar código', fr: 'Renvoyer le code', de: 'Code erneut senden',
  },
  countdown: {
    'zh-CN': '{seconds} 秒后可重发', en: 'Resend in {seconds}s', ja: 'あと {seconds} 秒で再送', ko: '{seconds}초 후 다시 보내기',
    'zh-TW': '{seconds} 秒後可重傳', es: 'Reenviar en {seconds} s', fr: 'Renvoyer dans {seconds} s', de: 'Erneut senden in {seconds} s',
  },
  invalidCode: {
    'zh-CN': '验证码错误或已过期，请检查邮件或获取新验证码。', en: 'The code may be incorrect or expired. Check your email or request a new code.',
    ja: 'コードを確認できませんでした。メールを確認するか新しいコードを送信してください。', ko: '코드를 확인할 수 없어요. 이메일을 확인하거나 새 코드를 받아 보세요.',
    'zh-TW': '無法驗證此驗證碼，請檢查郵件或取得新驗證碼。', es: 'No se pudo verificar el código. Revisa tu correo o solicita otro.',
    fr: 'Impossible de vérifier le code. Consultez votre boîte mail ou demandez un nouveau code.',
    de: 'Der Code konnte nicht bestätigt werden. Prüfe deine E-Mails oder fordere einen neuen Code an.',
  },
  offline: {
    'zh-CN': '邮箱验证需要联网。访客数据仍可在此设备使用。', en: 'Email verification needs a connection. Guest data is available on this device.',
    ja: 'メール確認には接続が必要です。ゲストの記録はこの端末で利用できます。', ko: '이메일 인증에는 연결이 필요해요. 게스트 데이터는 이 기기에서 사용할 수 있어요.',
    'zh-TW': '電子郵件驗證需要連線。訪客資料仍可在此裝置使用。', es: 'La verificación necesita conexión. Tus datos de invitado siguen disponibles.',
    fr: 'La vérification nécessite une connexion. Vos données invité restent disponibles sur cet appareil.',
    de: 'Die Bestätigung braucht eine Verbindung. Gastdaten bleiben auf diesem Gerät verfügbar.',
  },
  signedIn: {
    'zh-CN': '已登录', en: 'Signed in', ja: 'ログイン済み', ko: '로그인됨',
    'zh-TW': '已登入', es: 'Sesión iniciada', fr: 'Connecté', de: 'Angemeldet',
  },
  guestMerged: {
    'zh-CN': '本机访客记录已合并并同步。', en: 'Guest records from this device were merged and synced.',
    ja: 'この端末のゲスト記録を統合して同期しました。', ko: '이 기기의 게스트 기록을 병합하고 동기화했어요.',
    'zh-TW': '此裝置的訪客紀錄已合併並同步。', es: 'Los registros de invitado de este dispositivo se combinaron y sincronizaron.',
    fr: 'Les données invité de cet appareil ont été fusionnées et synchronisées.',
    de: 'Gasteinträge dieses Geräts wurden zusammengeführt und synchronisiert.',
  },
})

export const accountMenuMessages = defineMessages({
  account: {
    'zh-CN': '账号', en: 'Account', ja: 'アカウント', ko: '계정',
    'zh-TW': '帳號', es: 'Cuenta', fr: 'Compte', de: 'Konto',
  },
  signIn: {
    'zh-CN': '登录 / 注册', en: 'Sign in / Register', ja: 'ログイン・登録', ko: '로그인 / 가입',
    'zh-TW': '登入 / 註冊', es: 'Entrar / Registrarse', fr: 'Connexion / Inscription', de: 'Anmelden / Registrieren',
  },
  close: {
    'zh-CN': '关闭账号菜单', en: 'Close account menu', ja: 'アカウントメニューを閉じる', ko: '계정 메뉴 닫기',
    'zh-TW': '關閉帳號選單', es: 'Cerrar menú de cuenta', fr: 'Fermer le menu du compte', de: 'Kontomenü schließen',
  },
  guest: {
    'zh-CN': '继续以访客身份使用', en: 'Continue as a guest', ja: 'ゲストとして続ける', ko: '게스트로 계속하기',
    'zh-TW': '繼續以訪客身分使用', es: 'Continuar como invitado', fr: 'Continuer en tant qu’invité', de: 'Als Gast fortfahren',
  },
  sessionExpired: {
    'zh-CN': '登录会话已过期。再次验证邮箱即可打开原有账号数据。',
    en: 'Your session expired. Verify your email again to open your account data.',
    ja: 'セッションの有効期限が切れました。メールを再確認するとアカウントのデータを開けます。',
    ko: '로그인 세션이 만료되었어요. 이메일을 다시 인증하면 계정 데이터를 열 수 있어요.',
    'zh-TW': '登入工作階段已過期。再次驗證電子郵件即可開啟原有帳號資料。',
    es: 'Tu sesión caducó. Verifica tu correo de nuevo para acceder a tus datos.',
    fr: 'Votre session a expiré. Vérifiez de nouveau votre e-mail pour retrouver vos données.',
    de: 'Deine Sitzung ist abgelaufen. Bestätige deine E-Mail erneut, um auf deine Kontodaten zuzugreifen.',
  },
})
