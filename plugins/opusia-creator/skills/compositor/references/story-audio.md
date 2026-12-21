# 動画の元音・追加台詞・劇伴を本編に組む

**全形式の納品前に BGM トラックだけをミュートして確認する。** 劇伴が消え、台詞・SE・環境音が残ること。
曲は独立した素材と変数に束ね、映像を作り直さずに替えられるようにする。検査後は設定を戻す。
元音に曲が混ざっていたら二曲を重ねず、差し替えられない区間を明記。設定値だけなら聴感は未確認とする。

1. **動画の元音を活かす。** 現場音・効果音が入ったシーンをタイムラインで鳴らす。動画タグを
   編集する場合は `data-has-audio="true"` を使い、`muted` は外す。確定動画を差し替えたら、
   元音が残っていることとシーンの再生区間を確認する。
2. **追加台詞と劇伴を別々に配置する。** それぞれ独立した `<audio>` クリップとトラックに置き、
   `data-var-src` の変数へ `bind_composition_variable` で音素材を束ねる。配置・差し替え後は
   `list_composition_variables` の `resolved_asset_id` が意図した素材を指し、`is_placeholder` や
   `is_orphan` が立っていないことを確かめる。
3. **台詞と物語上の効果音を聞ける音量にする。** 台詞と重なる区間では劇伴を下げ、水音や紙の音
   などの前後も再生して調整する。シーン動画に台詞が含まれる区間は、必要に応じて劇伴側の
   音量オートメーションで調整する。音量や配置を変えたら該当区間を見直す。
4. **現在の版を書き出す。** Opusia では `get_composition_bundle` → `hyperframes check` →
   現在の `head_seq` に `record_check` → `render_composition` の順に進める（`compositor` §2・§5）。
   [HyperFrames CLI の check](https://github.com/heygen-com/hyperframes/blob/main/docs/packages/cli.mdx#check)
5. **完成 MP4 を再生する。** 台詞・環境音・物語上の効果音・劇伴を、それぞれ鳴るはずの時刻で
   聴く。冒頭・末尾と修正箇所も確認する。音声ストリームの有無や自動 QC は実測値として使い、
   音の内容を確認できない環境では、該当時刻を添えて人に確認を渡す。

元音・追加台詞・劇伴は Opusia の本編タイムラインに置いて調整し、完成 MP4 は
`render_composition` で書き出す。手元でミックスや書き出しをして終えない
（`director` の `references/local-vs-server.md`）。
