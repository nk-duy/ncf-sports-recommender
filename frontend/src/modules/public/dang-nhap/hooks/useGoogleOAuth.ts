'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { notifications } from '@mantine/notifications';
import { useAuthStore } from '@/shared/store/authStore';
import { resolveApiBaseUrl } from '@/shared/lib/apiUrl';

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: GoogleTokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => GoogleTokenClient;
}

interface GoogleWindow extends Window {
  google?: {
    accounts?: {
      oauth2?: GoogleAccountsOAuth2;
    };
  };
}

const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
let gisLoadPromise: Promise<void> | null = null;

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google OAuth chỉ khả dụng trên trình duyệt.'));
  }

  const win = window as GoogleWindow;
  if (win.google?.accounts?.oauth2) {
    return Promise.resolve();
  }

  if (gisLoadPromise) {
    return gisLoadPromise;
  }

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GIS_SCRIPT_SRC}"]`
    );
    if (existing) {
      if (win.google?.accounts?.oauth2) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          gisLoadPromise = null;
          reject(new Error('Không thể tải Google Identity Services.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error('Không thể tải thư viện đăng nhập Google. Vui lòng kiểm tra kết nối mạng.'));
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

export function useGoogleOAuth() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectPath = searchParams.get('redirect');

  const envClientId = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '').trim();
  const [fetchedClientId, setFetchedClientId] = useState<string>('');
  const googleClientId = envClientId || fetchedClientId;
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState('');

  useEffect(() => {
    if (envClientId) {
      return;
    }

    let cancelled = false;
    const apiUrl = resolveApiBaseUrl();
    fetch(`${apiUrl}/auth/google-config`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { enabled?: boolean; client_id?: string } | null) => {
        if (!cancelled && data?.enabled && data.client_id) {
          setFetchedClientId(data.client_id.trim());
        }
      })
      .catch(() => {
        // Bỏ qua nếu backend chưa phản hồi config; giữ fallback OTP / tài khoản mẫu
      });

    return () => {
      cancelled = true;
    };
  }, [envClientId]);

  useEffect(() => {
    if (googleClientId) {
      void loadGoogleIdentityScript().catch(() => {});
    }
  }, [googleClientId]);

  const completeCustomerLogin = useCallback(
    async (accessToken: string) => {
      const apiUrl = resolveApiBaseUrl();
      const userRes = await fetch(`${apiUrl}/auth/me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!userRes.ok) {
        throw new Error('Không thể tải thông tin hồ sơ người dùng.');
      }

      const user = await userRes.json();
      if (user.role === 'admin') {
        throw new Error(
          'Tài khoản Quản trị viên bắt buộc đăng nhập bằng tên đăng nhập và mật khẩu.'
        );
      }

      useAuthStore.getState().login(accessToken, user);
      notifications.show({
        title: 'Đăng nhập thành công',
        message: `Chào mừng ${user.full_name || user.username} đến với KADY Sports!`,
        color: 'green',
      });

      const destination =
        redirectPath && !redirectPath.startsWith('/admin') ? redirectPath : '/';
      router.push(destination);
    },
    [redirectPath, router]
  );

  const exchangeGoogleToken = useCallback(
    async (payload: {
      access_token?: string;
      credential?: string;
      interested_sports?: string[];
    }) => {
      const apiUrl = resolveApiBaseUrl();
      const res = await fetch(`${apiUrl}/auth/google-oauth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Xác thực Google không thành công.');
      }

      await completeCustomerLogin(data.access_token);
    },
    [completeCustomerLogin]
  );

  const triggerGoogleOAuthPopup = useCallback(
    async (interestedSports: string[] = []): Promise<boolean> => {
      let clientId = googleClientId.trim();
      if (!clientId) {
        try {
          const apiUrl = resolveApiBaseUrl();
          const res = await fetch(`${apiUrl}/auth/google-config`);
          if (res.ok) {
            const data: { enabled?: boolean; client_id?: string } = await res.json();
            if (data?.enabled && data.client_id) {
              clientId = data.client_id.trim();
              setFetchedClientId(clientId);
            }
          }
        } catch {
          // ignore network error here; handled below
        }
      }

      if (!clientId) {
        setGoogleError('Chưa cấu hình Google Client ID.');
        return false;
      }

      setGoogleError('');
      setGoogleLoading(true);

      try {
        await loadGoogleIdentityScript();
        const oauth2 = (window as GoogleWindow).google?.accounts?.oauth2;
        if (!oauth2) {
          throw new Error('Không thể khởi tạo Google OAuth 2.0 trên trình duyệt.');
        }

        const tokenClient = oauth2.initTokenClient({
          client_id: clientId,
          scope: 'openid email profile',
          callback: (tokenResponse: GoogleTokenResponse) => {
            if (tokenResponse.error || !tokenResponse.access_token) {
              setGoogleLoading(false);
              if (tokenResponse.error !== 'access_denied') {
                setGoogleError(
                  tokenResponse.error_description ||
                    'Đăng nhập Google không hoàn tất. Vui lòng thử lại.'
                );
              }
              return;
            }

            void exchangeGoogleToken({
              access_token: tokenResponse.access_token,
              interested_sports: interestedSports,
            })
              .catch((err: unknown) => {
                setGoogleError(
                  err instanceof Error
                    ? err.message
                    : 'Lỗi kết nối khi xác thực Google.'
                );
              })
              .finally(() => {
                setGoogleLoading(false);
              });
          },
          error_callback: (err) => {
            setGoogleLoading(false);
            if (err?.type === 'popup_closed') {
              return;
            }
            if (err?.type === 'popup_failed_to_open') {
              setGoogleError(
                'Trình duyệt đã chặn cửa sổ đăng nhập Google. Vui lòng cho phép popup và thử lại.'
              );
              return;
            }
            setGoogleError(err?.message || 'Không thể mở cửa sổ đăng nhập Google.');
          },
        });

        tokenClient.requestAccessToken({ prompt: 'select_account' });
        return true;
      } catch (err: unknown) {
        setGoogleLoading(false);
        setGoogleError(
          err instanceof Error
            ? err.message
            : 'Không thể kết nối đến Google Identity Services.'
        );
        return false;
      }
    },
    [exchangeGoogleToken, googleClientId]
  );

  return {
    googleClientId,
    isGoogleConfigured: Boolean(googleClientId.trim()),
    googleLoading,
    googleError,
    clearGoogleError: () => setGoogleError(''),
    completeCustomerLogin,
    triggerGoogleOAuthPopup,
  };
}
