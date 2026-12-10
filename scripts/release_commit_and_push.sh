#!/bin/bash
# 发布 workflow 的「回写仓库」步骤：提交版本号 → rebase 到最新 master → 原子推送 commit + tag。
#
# 为什么不能直接 `git push origin HEAD --tags`（2026-12-10 实战）：
# release job 检出的是触发时那个 commit，构建要几十分钟，期间 master 很可能已经被
# 别的提交推进。直接 push 会被 `fetch first` 拒绝 —— 而 tag 往往先推出去了，
# 留下一个不在 master 上的孤儿 release tag，之后同版本发布会被它永久挡住。
#
# 所以：先 fetch + rebase，再校验 HEAD 的版本号仍是本次构建的版本（不是则说明
# 构建期间有更晚的发布，产物对应不到任何提交，直接失败比打错位的 tag 好），
# 最后用 --atomic 同时推 master 和 tag：要么都落地，要么都不。
#
# Usage: release_commit_and_push.sh <windows|mac|linux>

set -euo pipefail

PLATFORM="${1:?usage: release_commit_and_push.sh <windows|mac|linux>}"
VERSION="$(node -p "require('./package.json').version")"
TAG="v${VERSION}"

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

git add package.json package-lock.json src-tauri/tauri.conf.json src-tauri/Cargo.toml src-tauri/Cargo.lock
git status --short
if ! git diff --cached --quiet; then
    git commit -m "v${VERSION}" -m "chore(release): bump to v${VERSION} via ${PLATFORM}-release workflow"
fi

git fetch origin master
if ! git rebase origin/master; then
    git rebase --abort || true
    echo "::error::版本号回写与远端 master 冲突（构建期间版本文件被改过），需人工处理"
    exit 1
fi

HEAD_VERSION="$(node -p "require('./package.json').version")"
if [ "$HEAD_VERSION" != "$VERSION" ]; then
    echo "::error::本次构建的是 ${VERSION}，但 master 已经是 ${HEAD_VERSION} —— 构建期间有更晚的发布，请重跑"
    exit 1
fi

git tag -f "$TAG"
git push --atomic origin "HEAD:master" "refs/tags/${TAG}"
