# 問い合わせ対応支援システム（フロントエンドのみ / 仮データ）

本ディレクトリは、仕様書（`システム全体仕様書.md` / `画面仕様書.md` / `テスト仕様書（画面テスト）.md`）に基づく**フロントエンドのみ**のデモ実装です。

- サーバー処理/DB/認証/外部連携は実装しません
- データは **localStorage（ブラウザ内）** に仮保存します
- **AIは返信文の「下書きのみ」生成**（ダミー実装）で、**自動送信は絶対にしません**
- **承認なしで送信できない**ように状態遷移で制御します
- **操作履歴・承認履歴・返信履歴**を保持します

## 起動方法

ブラウザのセキュリティ制限を避けるため、簡易HTTPサーバーで開くことを推奨します。

### 方法A: Python（推奨）

```bash
python3 -m http.server 5173 --directory /Users/r_mizuguchi/Desktop/sampleTraining/frontend
```

起動後、ブラウザで `http://localhost:5173` を開きます。

### 方法B: ファイル直開き（簡易）

`frontend/index.html` をブラウザで直接開いても動く場合があります（環境によってはES Modulesが制限されます）。

## 画面

- 検索画面 `#/search`
- 返信作成（AI下書き生成） `#/compose/:inquiryId`
- 編集 `#/edit/:caseId`
- 承認 `#/approve/:caseId`
- 履歴閲覧 `#/history`
- テンプレート管理 `#/templates`


