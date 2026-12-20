-- Login panel admin cukup email + password; verifikasi OTP/2FA tidak diwajibkan.
update public.platform_settings
set require_2fa_for_admins = false,
    updated_at = now()
where id = 1;
