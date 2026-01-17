import { nowIso, uid } from "./utils.js";

export function createSeedState() {
  const t0 = new Date();
  t0.setMinutes(t0.getMinutes() - 30);

  const inquiries = [
    {
      id: "inq_001",
      receivedAt: nowIso(),
      subject: "ログインできません（パスワード再設定）",
      body:
        "お世話になっております。ログインできなくなりました。パスワード再設定のメールが届きません。\n" +
        "メール: taro.yamada@example.com\n" +
        "電話: 090-1234-5678\n",
      channel: "email", // 確認事項：対象チャネル（今回はメール想定）
      status: "未対応",
    },
    {
      id: "inq_002",
      receivedAt: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
      subject: "返金（払い戻し）の手続きについて",
      body: "キャンセルしました。返金はいつになりますか？手続き方法を教えてください。",
      channel: "email",
      status: "未対応",
    },
    {
      id: "inq_003",
      receivedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
      subject: "請求書の宛名変更をしたい",
      body: "請求書の宛名を『株式会社サンプル』に変更できますか？",
      channel: "email",
      status: "未対応",
    },
  ];

  // 過去の対応履歴（検索/AI参考用の仮データ）
  const pastCase1 = {
    id: "case_past_001",
    inquiryId: "inq_past_001",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 20).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 20).toISOString(),
    state: "sent",
    actor: "佐藤",
    draftText: "（過去下書き）ログイン不具合についてご案内します…",
    editedText:
      "お問い合わせありがとうございます。\n" +
      "パスワード再設定メールが届かない場合、迷惑メールフォルダをご確認ください。届かない場合は、登録メールアドレスに誤りがないかご確認の上、再度お試しください。\n" +
      "解決しない場合は、こちらで調査しますのでご利用環境（端末/OS/ブラウザ）をご返信ください。",
    approval: { approvedBy: "鈴木", approvedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 20).toISOString() },
    send: { sentBy: "佐藤", sentAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 20).toISOString() },
    revisions: [],
  };

  const templates = [
    {
      id: "tpl_001",
      name: "ログイン不可（再設定メール未着）",
      category: "ログイン",
      scope: "部門",
      body:
        "お問い合わせありがとうございます。\n" +
        "パスワード再設定メールが届かない場合、迷惑メールフォルダをご確認ください。\n" +
        "また、登録メールアドレスに誤りがないかをご確認の上、再度お試しください。\n" +
        "解決しない場合は、ご利用環境（端末/OS/ブラウザ）をご返信ください。こちらで調査いたします。",
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString(),
      createdBy: "鈴木",
    },
    {
      id: "tpl_002",
      name: "返金（払い戻し）案内",
      category: "返金",
      scope: "部門",
      body:
        "お問い合わせありがとうございます。\n" +
        "返金はキャンセル確定後、通常3〜5営業日でご利用の決済手段へ返金されます。\n" +
        "反映までお時間がかかる場合がありますので、しばらくお待ちください。\n" +
        "期限を過ぎても反映がない場合は、決済日時と注文番号をご連絡ください。",
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10).toISOString(),
      createdBy: "佐藤",
    },
  ];

  return {
    version: 1,
    inquiries,
    cases: [pastCase1],
    templates,
    operationLogs: [
      {
        id: uid("op"),
        at: t0.toISOString(),
        actor: "佐藤",
        role: "support",
        action: "seed",
        detail: "初期データを投入",
      },
    ],
    approvalLogs: [],
    replyHistories: [],
    ui: { activeCaseId: null, draftTemplateSource: null, aiGeneratingCaseId: null },
  };
}


