#!/bin/sh
# Install this repo's git hooks. Run once per clone, from inside it. The hooks
# go in the shared git directory, so every linked worktree gets them too,
# whatever branch it has checked out. Run again to pick up a newer hook.
set -eu

src=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)/git-hooks/pre-commit

if path=$(git config --get core.hooksPath); then
  echo "core.hooksPath is set to '$path', so git would not run a hook installed here." >&2
  echo "Unset it, or call $src from the pre-commit hook in that directory." >&2
  exit 1
fi

dir=$(git rev-parse --git-common-dir)/hooks
dest=$dir/pre-commit

if [ -e "$dest" ] && ! grep -q "gurmukhi-kosh branch guard" "$dest"; then
  echo "$dest exists and is not ours; leaving it alone." >&2
  exit 1
fi

mkdir -p "$dir"
cp "$src" "$dest"
chmod +x "$dest"
echo "Installed $dest"
