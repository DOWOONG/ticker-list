import { app } from 'electron';
import { autoUpdater } from 'electron-updater';

let updateCheckHandler: ((message: string) => void) | null = null;

export function setUpdateCheckHandler(handler: (message: string) => void): void {
  updateCheckHandler = handler;
}

export function setupAutoUpdater(): void {
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('update-available', (info) => {
    updateCheckHandler?.(`새 버전 ${info.version} 사용 가능 — 다운로드 중…`);
    void autoUpdater.downloadUpdate();
  });

  autoUpdater.on('update-not-available', () => {
    updateCheckHandler?.('최신 버전입니다.');
  });

  autoUpdater.on('update-downloaded', () => {
    updateCheckHandler?.('업데이트 준비 완료 — 재시작하면 적용됩니다.');
    autoUpdater.quitAndInstall();
  });

  autoUpdater.on('error', (error) => {
    const message = error instanceof Error ? error.message : String(error);
    updateCheckHandler?.(`업데이트 확인 실패: ${message}`);
  });

  setTimeout(() => {
    void autoUpdater.checkForUpdates().catch(() => {
      // publish 서버 미설정 시 무시
    });
  }, 5000);
}

export async function checkForUpdatesManually(): Promise<string> {
  if (!app.isPackaged) {
    return '개발 모드에서는 업데이트 확인을 사용할 수 없습니다.';
  }

  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      updateCheckHandler = null;
      resolve('업데이트 확인 시간이 초과되었습니다.');
    }, 15000);

    updateCheckHandler = (message) => {
      clearTimeout(timeout);
      updateCheckHandler = null;
      resolve(message);
    };

    void autoUpdater.checkForUpdates().catch((error: unknown) => {
      clearTimeout(timeout);
      updateCheckHandler = null;
      const message = error instanceof Error ? error.message : String(error);
      resolve(`업데이트 확인 실패: ${message}`);
    });
  });
}
