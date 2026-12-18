#!/bin/bash
# === Solitaire Royale Build Script ===
# Builds distributables for all platforms using Docker.
#
# Usage:
#   ./build.sh          - Build Linux AppImage
#   ./build.sh win      - Build Windows (requires wine in Docker)
#   ./build.sh test     - Run unit tests only
#   ./build.sh e2e      - Run E2E tests (requires display)
#   ./build.sh all      - Build all available targets

set -e

IMAGE_NAME="solitaire-build"
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "=== Solitaire Royale Build System ==="
echo "Project: $PROJECT_DIR"
echo ""

# Build the Docker image if needed
build_image() {
    echo "--- Building Docker image ---"
    docker build -f "$PROJECT_DIR/docker/Dockerfile" -t "$IMAGE_NAME" "$PROJECT_DIR"
    echo ""
}

run_tests() {
    echo "--- Running unit tests ---"
    docker run --rm "$IMAGE_NAME" sh -c "npx jest --config jest.config.js --verbose"
    echo ""
}

build_linux() {
    echo "--- Building Linux AppImage ---"
    mkdir -p "$PROJECT_DIR/release"
    docker run --rm -v "$PROJECT_DIR:/app" -w /app "$IMAGE_NAME" \
        sh -c "npx electron-builder --linux AppImage --publish never"
    echo "Linux build complete! Check release/ directory."
    echo ""
}

build_windows() {
    echo "--- Building Windows (NSIS + Portable) ---"
    echo "Note: Windows builds from Linux require wine64."
    mkdir -p "$PROJECT_DIR/release"
    docker run --rm -v "$PROJECT_DIR:/app" -w /app "$IMAGE_NAME" \
        sh -c "npx electron-builder --win --publish never"
    echo "Windows build complete! Check release/ directory."
    echo ""
}

run_e2e() {
    echo "--- Running E2E tests ---"
    docker run --rm -v "$PROJECT_DIR:/app" -w /app "$IMAGE_NAME" \
        sh -c "xvfb-run --auto-servernum npx playwright test"
    echo ""
}

# Main
build_image

case "${1:-linux}" in
    test)
        run_tests
        ;;
    linux)
        build_linux
        ;;
    win)
        build_windows
        ;;
    e2e)
        run_tests
        run_e2e
        ;;
    all)
        run_tests
        build_linux
        build_windows
        ;;
    *)
        echo "Usage: $0 [test|linux|win|e2e|all]"
        exit 1
        ;;
esac

echo "=== Done ==="