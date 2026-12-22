import os

# 無視するフォルダ（ここが重要）
IGNORE_DIRS = {
    "node_modules", ".venv", "__pycache__", ".git", 
    "dist", "build", "artifacts", "uploads", ".idea", ".vscode"
}

# 無視する拡張子（バイナリファイルや不要なもの）
IGNORE_EXTENSIONS = {
    ".pyc", ".pkl", ".png", ".jpg", ".jpeg", ".gif", ".ico", 
    ".csv", ".xlsx", ".zip", ".pdf", ".sqlite", ".db"
}

# 含めたいファイルの拡張子（これ以外は無視）
TARGET_EXTENSIONS = {
    ".py", ".js", ".jsx", ".ts", ".tsx", ".html", ".css", 
    ".json", ".md", ".txt", ".sql"  # .env は秘密情報を含むため対象外
}

OUTPUT_FILE = "project_code_summary.txt"

def pack_project():
    current_dir = os.getcwd()
    
    with open(OUTPUT_FILE, "w", encoding="utf-8") as outfile:
        # フォルダを巡回
        for root, dirs, files in os.walk(current_dir):
            # 無視リストにあるフォルダを探索対象から外す
            dirs[:] = [d for d in dirs if d not in IGNORE_DIRS]
            
            for file in files:
                ext = os.path.splitext(file)[1].lower()
                
                # ターゲット拡張子に含まれる、かつ無視拡張子に含まれない場合のみ処理
                if ext in TARGET_EXTENSIONS and ext not in IGNORE_EXTENSIONS:
                    # 出力ファイル自体は読み込まない
                    if file == OUTPUT_FILE or file == "pack_code.py":
                        continue

                    file_path = os.path.join(root, file)
                    # プロジェクトルートからの相対パスを取得
                    rel_path = os.path.relpath(file_path, current_dir)
                    
                    try:
                        with open(file_path, "r", encoding="utf-8") as infile:
                            content = infile.read()
                            
                            # AIが理解しやすい形式で書き込み
                            outfile.write(f"\n{'='*50}\n")
                            outfile.write(f"File: {rel_path}\n")
                            outfile.write(f"{'='*50}\n")
                            outfile.write(content + "\n")
                            print(f"Packed: {rel_path}")
                            
                    except Exception as e:
                        print(f"Skipped {rel_path}: {e}")

    print(f"\n完了しました！ '{OUTPUT_FILE}' をGeminiにアップロードしてください。")

if __name__ == "__main__":
    pack_project()