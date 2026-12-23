#!/usr/bin/env sh
set -eu
here=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
has() { command -v "$1" >/dev/null 2>&1; }
mode=${1:-check}
case "$mode" in
  --install)
    if [ "$(uname)" = Darwin ] && has brew; then
      has node || brew install node
      has git || brew install git
      has pandoc || brew install pandoc
      has pdfinfo || brew install poppler
      has code || brew install --cask visual-studio-code
      has xelatex || has pdflatex || has tlmgr || brew install --cask mactex-no-gui
    elif has apt-get; then
      sudo apt-get update
      sudo apt-get install nodejs git pandoc poppler-utils
      if ! has xelatex && ! has pdflatex && ! has tlmgr; then
        sudo apt-get install texlive-xetex texlive-lang-chinese texlive-bibtex-extra texlive-latex-extra latexmk biber
      fi
    else
      echo "Install Node.js 20+, TeX Live, Git, Pandoc and Poppler with your package manager." >&2
      exit 1
    fi
    if has code; then code --install-extension james-yu.latex-workshop; else echo "Install VS Code and run with --extension."; fi
    ;;
  --extension) code --install-extension james-yu.latex-workshop ;;
  check) ;;
  *) echo "Usage: sh scripts/setup.sh [--install|--extension]" >&2; exit 1 ;;
esac
node "$here/thesis.mjs" doctor .
