import { defineMessages } from '..'

export const insightsMessages = defineMessages({
  unrecorded: { en: 'Not recorded', 'zh-CN': '未记录', 'zh-TW': '未記錄', ja: '未記録',
    ko: '기록 없음', es: 'Sin registro', fr: 'Non renseigné', de: 'Nicht erfasst' },
  title: {
    'zh-CN': '睡眠洞察', en: 'Sleep insights', ja: '睡眠の傾向', ko: '수면 인사이트', 'zh-TW': '睡眠洞察', es: 'Tendencias del sueño', fr: 'Tendances du sommeil', de: 'Schlaftrends',
  },
  dateRange: {
    'zh-CN': '日期范围', en: 'Date range', ja: '表示期間', ko: '날짜 범위', 'zh-TW': '日期範圍', es: 'Intervalo de fechas', fr: 'Période', de: 'Zeitraum',
  },
  summary: {
    'zh-CN': '数据概览', en: 'Summary metrics', ja: '集計の概要', ko: '요약 지표', 'zh-TW': '數據總覽', es: 'Resumen de indicadores', fr: 'Résumé des indicateurs', de: 'Kennzahlen im Überblick',
  },
  recordedDays: {
    'zh-CN': '已记录天数', en: 'Recorded days', ja: '記録した日数', ko: '기록한 날', 'zh-TW': '已記錄天數', es: 'Días registrados', fr: 'Jours renseignés', de: 'Erfasste Tage',
  },
  outOfDays: {
    'zh-CN': '共 {days}', en: 'of {days}', ja: '全 {days}', ko: '총 {days}', 'zh-TW': '共 {days}', es: 'de {days}', fr: 'sur {days}', de: 'von {days}',
  },
  averageSleep: {
    'zh-CN': '平均睡眠质量', en: 'Average sleep quality', ja: '睡眠の平均評価', ko: '평균 수면의 질', 'zh-TW': '平均睡眠品質', es: 'Calidad media del sueño', fr: 'Qualité moyenne du sommeil', de: 'Ø Schlafqualität',
  },
  averageFocus: {
    'zh-CN': '平均专注度', en: 'Average focus', ja: '平均集中度', ko: '평균 집중도', 'zh-TW': '平均專注度', es: 'Concentración media', fr: 'Concentration moyenne', de: 'Ø Konzentration',
  },
  averageWindDownStart: {
    'zh-CN': '平均放松开始时间', en: 'Average wind-down start', ja: '平均リラックス開始時刻', ko: '평균 휴식 시작 시각', 'zh-TW': '平均放鬆開始時間', es: 'Hora media de inicio del descanso', fr: 'Heure moyenne de début de détente', de: 'Ø Beginn der Entspannung',
  },
  localTime: {
    'zh-CN': '当地时间', en: 'local time', ja: '現地時刻', ko: '현지 시각', 'zh-TW': '當地時間', es: 'hora local', fr: 'heure locale', de: 'Ortszeit',
  },
  streak: {
    'zh-CN': '连续记录', en: 'Recording streak', ja: '連続記録', ko: '연속 기록', 'zh-TW': '連續記錄', es: 'Racha de registros', fr: 'Série de jours renseignés', de: 'Tage in Folge',
  },
  loading: {
    'zh-CN': '正在加载睡眠洞察…', en: 'Loading your insights…', ja: '睡眠の傾向を読み込んでいます…', ko: '수면 인사이트를 불러오는 중…', 'zh-TW': '正在載入睡眠洞察…', es: 'Cargando tus tendencias…', fr: 'Chargement de vos tendances…', de: 'Deine Trends werden geladen…',
  },
  scoresTitle: {
    'zh-CN': '睡眠质量和专注度', en: 'Sleep quality and focus', ja: '睡眠の質と集中度', ko: '수면의 질과 집중도', 'zh-TW': '睡眠品質和專注度', es: 'Calidad del sueño y concentración', fr: 'Qualité du sommeil et concentration', de: 'Schlafqualität und Konzentration',
  },
  scoresIntro: {
    'zh-CN': '每日自评 · 1–5 分', en: 'Daily self-ratings · 1–5', ja: '毎日の自己評価・1〜5', ko: '일일 자기 평가 · 1~5점', 'zh-TW': '每日自評 · 1–5 分', es: 'Autoevaluación diaria · 1–5', fr: 'Autoévaluation quotidienne · 1–5', de: 'Tägliche Selbsteinschätzung · 1–5',
  },
  legend: {
    'zh-CN': '图例', en: 'Chart legend', ja: 'グラフの凡例', ko: '차트 범례', 'zh-TW': '圖例', es: 'Leyenda del gráfico', fr: 'Légende du graphique', de: 'Diagrammlegende',
  },
  sleepQuality: {
    'zh-CN': '睡眠质量', en: 'Sleep quality', ja: '睡眠の質', ko: '수면의 질', 'zh-TW': '睡眠品質', es: 'Calidad del sueño', fr: 'Qualité du sommeil', de: 'Schlafqualität',
  },
  focus: {
    'zh-CN': '专注度', en: 'Focus', ja: '集中度', ko: '집중도', 'zh-TW': '專注度', es: 'Concentración', fr: 'Concentration', de: 'Konzentration',
  },
  scoresChart: {
    'zh-CN': '每日睡眠质量和专注度评分', en: 'Daily sleep quality and focus scores', ja: '毎日の睡眠の質と集中度の評価', ko: '일일 수면 및 집중도 점수', 'zh-TW': '每日睡眠品質和專注度評分', es: 'Valoraciones diarias de sueño y concentración', fr: 'Évaluations quotidiennes du sommeil et de la concentration', de: 'Tägliche Werte für Schlafqualität und Konzentration',
  },
  viewScores: {
    'zh-CN': '查看记录评分', en: 'View check-in scores', ja: '記録した評価を見る', ko: '기록 점수 보기', 'zh-TW': '查看記錄評分', es: 'Ver las valoraciones', fr: 'Voir les évaluations', de: 'Bewertungen ansehen',
  },
  recordedScores: {
    'zh-CN': '已记录评分', en: 'Recorded check-in scores', ja: '記録した評価', ko: '저장된 기록 점수', 'zh-TW': '已記錄評分', es: 'Valoraciones registradas', fr: 'Évaluations enregistrées', de: 'Erfasste Bewertungen',
  },
  date: {
    'zh-CN': '日期', en: 'Date', ja: '日付', ko: '날짜', 'zh-TW': '日期', es: 'Fecha', fr: 'Date', de: 'Datum',
  },
  emptyScores: {
    'zh-CN': '从第一条记录开始，慢慢看见趋势。', en: 'Your first check-in starts the trend.', ja: '最初の記録から変化が見え始めます。', ko: '첫 기록으로 나의 변화를 살펴보세요.', 'zh-TW': '從第一筆記錄開始，慢慢看見趨勢。', es: 'Tu primera entrada inicia la tendencia.', fr: 'Votre première note marque le début de la tendance.', de: 'Mit deinem ersten Eintrag beginnt der Verlauf.',
  },
  emptyScoresHint: {
    'zh-CN': '记录昨晚的睡眠和今天早上的感受。', en: 'Log how you slept and felt this morning to see it here.', ja: '昨夜の睡眠や今朝の調子を記録してみましょう。', ko: '어떻게 잤는지, 오늘 아침은 어땠는지 기록해 보세요.', 'zh-TW': '記錄昨晚的睡眠和今天早上的感受。', es: 'Anota cómo dormiste y cómo te sentiste esta mañana.', fr: 'Notez comment vous avez dormi et comment vous vous êtes senti ce matin.', de: 'Halte fest, wie du geschlafen hast und wie du dich heute Morgen gefühlt hast.',
  },
  openJournal: {
    'zh-CN': '打开睡眠日记', en: 'Open sleep journal', ja: '睡眠日記を開く', ko: '수면 일지 열기', 'zh-TW': '開啟睡眠日記', es: 'Abrir el diario de sueño', fr: 'Ouvrir le journal de sommeil', de: 'Schlaftagebuch öffnen',
  },
  timeline: {
    'zh-CN': '放松时间线', en: 'Wind-down timeline', ja: 'リラックスの記録', ko: '휴식 시간표', 'zh-TW': '放鬆時間軸', es: 'Cronología de descanso', fr: 'Historique des séances de détente', de: 'Verlauf der Entspannungsübungen',
  },
  timelineIntro: {
    'zh-CN': '按反思日期显示已完成放松练习的当地开始时间。', en: 'Local start times for completed sessions, grouped by reflection date.', ja: '完了したセッションの開始時刻を、振り返りの日付ごとに表示します。', ko: '완료한 세션의 현지 시작 시각을 회고 날짜별로 표시합니다.', 'zh-TW': '依反思日期顯示已完成放鬆練習的當地開始時間。', es: 'Horas locales de inicio de las sesiones completadas, agrupadas por fecha de reflexión.', fr: 'Heures locales de début des séances terminées, regroupées par date de bilan.', de: 'Lokale Startzeiten abgeschlossener Übungen, gruppiert nach Reflexionsdatum.',
  },
  timelineChart: {
    'zh-CN': '已完成放松练习的开始时间', en: 'Completed wind-down session start times', ja: '完了したリラックスセッションの開始時刻', ko: '완료한 휴식 세션의 시작 시각', 'zh-TW': '已完成放鬆練習的開始時間', es: 'Horas de inicio de las sesiones de descanso completadas', fr: 'Heures de début des séances de détente terminées', de: 'Startzeiten abgeschlossener Entspannungsübungen',
  },
  reflectionDate: {
    'zh-CN': '反思日期', en: 'Reflection date', ja: '振り返りの日付', ko: '회고 날짜', 'zh-TW': '反思日期', es: 'Fecha de reflexión', fr: 'Date du bilan', de: 'Reflexionsdatum',
  },
  startTime: {
    'zh-CN': '开始时间', en: 'Start time', ja: '開始時刻', ko: '시작 시각', 'zh-TW': '開始時間', es: 'Hora de inicio', fr: 'Heure de début', de: 'Startzeit',
  },
  localStart: {
    'zh-CN': '当地开始时间 {time}', en: '{time} local start', ja: '現地の開始時刻 {time}', ko: '현지 시작 시각 {time}', 'zh-TW': '當地開始時間 {time}', es: 'Inicio a las {time}, hora local', fr: 'Début à {time}, heure locale', de: 'Beginn um {time} Ortszeit',
  },
  sessionLength: {
    'zh-CN': '练习时长 {duration}', en: 'Session length {duration}', ja: 'セッションの長さ {duration}', ko: '세션 길이 {duration}', 'zh-TW': '練習時長 {duration}', es: 'Duración de la sesión: {duration}', fr: 'Durée de la séance : {duration}', de: 'Dauer der Übung: {duration}',
  },
  windDownStart: {
    'zh-CN': '放松开始时间', en: 'Wind-down start', ja: 'リラックス開始', ko: '휴식 시작', 'zh-TW': '放鬆開始時間', es: 'Inicio del descanso', fr: 'Début de la détente', de: 'Beginn der Entspannung',
  },
  viewWindDown: {
    'zh-CN': '查看放松开始时间', en: 'View wind-down starts', ja: 'リラックスの開始時刻を見る', ko: '휴식 시작 시각 보기', 'zh-TW': '查看放鬆開始時間', es: 'Ver las horas de inicio del descanso', fr: 'Voir les heures de début des séances', de: 'Startzeiten ansehen',
  },
  recordedWindDown: {
    'zh-CN': '已完成放松练习', en: 'Completed wind-down sessions', ja: '完了したリラックスセッション', ko: '완료한 휴식 세션', 'zh-TW': '已完成放鬆練習', es: 'Sesiones de descanso completadas', fr: 'Séances de détente terminées', de: 'Abgeschlossene Entspannungsübungen',
  },
  start: {
    'zh-CN': '开始', en: 'Start', ja: '開始', ko: '시작', 'zh-TW': '開始', es: 'Inicio', fr: 'Début', de: 'Beginn',
  },
  duration: {
    'zh-CN': '时长', en: 'Duration', ja: '所要時間', ko: '소요 시간', 'zh-TW': '時長', es: 'Duración', fr: 'Durée', de: 'Dauer',
  },
  underAMinute: {
    'zh-CN': '不到 1 分钟', en: 'under 1 min', ja: '1分未満', ko: '1분 미만', 'zh-TW': '不到 1 分鐘', es: 'menos de 1 min', fr: 'moins de 1 min', de: 'unter 1 Min.',
  },
  emptyTimeline: {
    'zh-CN': '放松记录会出现在这里。', en: 'Your wind-downs will appear here.', ja: 'リラックスの記録がここに表示されます。', ko: '휴식 기록이 여기에 표시됩니다.', 'zh-TW': '放鬆記錄會顯示在這裡。', es: 'Tus sesiones de descanso aparecerán aquí.', fr: 'Vos séances de détente apparaîtront ici.', de: 'Hier findest du deine Entspannungsübungen.',
  },
  emptyTimelineHint: {
    'zh-CN': '完成一次呼吸或声音练习即可记录开始时间。', en: 'Complete a breathing or sound session to mark the time you began.', ja: '呼吸やサウンドのセッションを完了すると開始時刻が残ります。', ko: '호흡이나 사운드 세션을 완료하면 시작 시각이 기록됩니다.', 'zh-TW': '完成一次呼吸或聲音練習即可記錄開始時間。', es: 'Completa una sesión de respiración o sonido para registrar la hora de inicio.', fr: 'Terminez une séance de respiration ou de sons pour enregistrer son heure de début.', de: 'Schließe eine Atem- oder Klangübung ab, um ihre Startzeit zu erfassen.',
  },
  startRelaxing: {
    'zh-CN': '开始放松', en: 'Start relaxing', ja: 'リラックスを始める', ko: '휴식 시작하기', 'zh-TW': '開始放鬆', es: 'Empezar a relajarte', fr: 'Se détendre', de: 'Entspannung starten',
  },
  personal: {
    'zh-CN': '个人洞察', en: 'Personal insights', ja: 'あなたの睡眠の傾向', ko: '나의 기록 요약', 'zh-TW': '個人洞察', es: 'Observaciones personales', fr: 'Vos observations', de: 'Persönliche Einblicke',
  },
  emptyPersonal: {
    'zh-CN': '写下几次晨间记录，留意自己夜晚和清晨的变化。', en: 'A few check-ins can help you notice how your nights and mornings feel over time.', ja: '何日か記録を続けると、夜と朝の調子の変化が見えてきます。', ko: '며칠만 기록해도 밤과 아침의 컨디션 변화를 살펴볼 수 있어요.', 'zh-TW': '寫下幾次晨間記錄，留意自己夜晚和清晨的變化。', es: 'Unas cuantas entradas te ayudarán a observar cómo te sientes por las noches y por las mañanas.', fr: 'Quelques notes suffisent pour observer l’évolution de vos nuits et de vos matins.', de: 'Schon mit wenigen Einträgen kannst du Veränderungen am Abend und Morgen erkennen.',
  },
  sleepScoresSummary: {
    'zh-CN': '在这段时间记录的 {total} 天中，你有 {higher} 天的睡眠质量为 4 或 5 分。', en: 'You rated your sleep 4 or 5 on {higher} of {total} days in this period.', ja: 'この期間に記録した {total} 日のうち、{higher} 日で睡眠を 4 または 5 と評価しました。', ko: '이 기간에 기록한 {total}일 중 {higher}일의 수면 점수가 4점 또는 5점이었어요.', 'zh-TW': '在這段時間記錄的 {total} 天中，你有 {higher} 天的睡眠品質為 4 或 5 分。', es: 'Valoraste tu sueño con un 4 o un 5 en {higher} de los {total} días registrados en este periodo.', fr: 'Sur {total} jours renseignés pendant cette période, vous avez évalué votre sommeil à 4 ou 5 pendant {higher} jours.', de: 'Du hast deinen Schlaf an {higher} von {total} erfassten Tagen in diesem Zeitraum mit 4 oder 5 bewertet.',
  },
  focusScoresSummary: {
    'zh-CN': '睡眠质量为 4 或 5 分的日子，平均专注度为 {higher} 分。睡眠评分较低的日子，平均为 {lower} 分。', en: 'Your average focus score was {higher} on days with a sleep score of 4 or 5 and {lower} on days with lower sleep scores.', ja: '睡眠を 4 または 5 と評価した日の平均集中度は {higher}、それより低く評価した日の平均は {lower} でした。', ko: '수면 점수가 4점 또는 5점인 날의 평균 집중도는 {higher}점이었고, 수면 점수가 더 낮은 날에는 {lower}점이었어요.', 'zh-TW': '睡眠品質為 4 或 5 分的日子，平均專注度為 {higher} 分。睡眠評分較低的日子，平均為 {lower} 分。', es: 'Tu concentración media fue de {higher} los días en los que valoraste tu sueño con un 4 o un 5 y de {lower} los días con una valoración de sueño menor.', fr: 'Votre concentration moyenne était de {higher} les jours où votre sommeil était évalué à 4 ou 5, et de {lower} les jours où cette note était plus basse.', de: 'Deine Konzentration lag an Tagen mit einer Schlafbewertung von 4 oder 5 im Schnitt bei {higher}, an Tagen mit niedrigerer Bewertung bei {lower}.',
  },
  oneSession: {
    'zh-CN': '你完成的一次放松练习持续了 {duration}。', en: 'Your completed session lasted {duration}.', ja: '完了したセッションは {duration} でした。', ko: '완료한 세션은 {duration} 동안 진행되었어요.', 'zh-TW': '你完成的一次放鬆練習持續了 {duration}。', es: 'Tu sesión completada duró {duration}.', fr: 'Votre séance terminée a duré {duration}.', de: 'Deine abgeschlossene Übung dauerte {duration}.',
  },
  averageSession: {
    'zh-CN': '你已完成的放松练习平均持续 {duration}。', en: 'Your completed sessions averaged {duration}.', ja: '完了したセッションは平均 {duration} でした。', ko: '완료한 세션의 평균 길이는 {duration}이었어요.', 'zh-TW': '你已完成的放鬆練習平均持續 {duration}。', es: 'Tus sesiones completadas duraron {duration} de media.', fr: 'Vos séances terminées ont duré {duration} en moyenne.', de: 'Deine abgeschlossenen Übungen dauerten im Schnitt {duration}.',
  },
  goToJournal: {
    'zh-CN': '前往睡眠日记', en: 'Go to your journal', ja: '日記へ移動', ko: '내 수면 일지로 이동', 'zh-TW': '前往睡眠日記', es: 'Ir a tu diario', fr: 'Accéder à votre journal', de: 'Zum Schlaftagebuch',
  },
})
