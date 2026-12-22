import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import Feather from "@expo/vector-icons/Feather";
import { Button, T } from "./UI";
import { getSupabase } from "../src/lib/supabase";
import { apiGet } from "../src/lib/api";
import type { Profile } from "../src/types";

const inputStyle = {
  borderWidth: 1,
  borderColor: "#dbe3f2",
  borderRadius: 12,
  paddingHorizontal: 14,
  paddingVertical: 12,
  fontSize: 14,
  color: "#171b1a",
  backgroundColor: "#ffffff",
  fontFamily: "DM",
};

export default function LoginGate({
  onLogin,
}: {
  onLogin: (profile: Profile) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{
    title: string;
    message: string;
    action: string;
  } | null>(null);

  const submit = async () => {
    if (busy) return;
    if (!email.trim() || !password) {
      setError({
        title: "Isian belum lengkap",
        message: "Email dan kata sandi wajib diisi.",
        action: "Lengkapi isian lalu coba lagi. (LOGIN-01)",
      });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { error: authError } = await getSupabase().auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) {
        setError({
          title: "Gagal masuk",
          message: "Email atau kata sandi tidak cocok.",
          action: "Periksa lalu coba lagi, atau minta Pemilik mengatur ulang akun. (LOGIN-01)",
        });
        return;
      }
      const { profile } = await apiGet<{ profile: Profile }>("/api/v2/absensi/profil");
      onLogin(profile);
    } catch {
      setError({
        title: "Koneksi gagal",
        message: "Tidak dapat menghubungi server Nuvora.",
        action: "Periksa internet lalu coba lagi. (SYNC-01)",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#f5f7fc" }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 22 }}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={{
            alignSelf: "center",
            width: "100%",
            maxWidth: 420,
            backgroundColor: "#ffffff",
            borderRadius: 22,
            padding: 24,
            borderWidth: 1,
            borderColor: "#e7ecf6",
          }}
        >
          <Image
            source={require("../assets/images/nubi-hello-paw.png")}
            style={{ width: 72, height: 72, alignSelf: "center" }}
            contentFit="contain"
          />
          <T size={22} display bold style={{ textAlign: "center", marginTop: 14 }}>
            Ruang Karyawan
          </T>
          <T size={13} style={{ textAlign: "center", marginTop: 6 }} color="#5b6472">
            Masuk dengan akun yang dibuat Pemilik usaha. Tidak perlu daftar.
          </T>
          <View style={{ gap: 12, marginTop: 20 }}>
            <View>
              <T size={12} bold style={{ marginBottom: 6 }}>
                Email
              </T>
              <TextInput
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="nama@usahaku.id"
                placeholderTextColor="#9aa3b2"
                style={inputStyle}
              />
            </View>
            <View>
              <T size={12} bold style={{ marginBottom: 6 }}>
                Kata sandi
              </T>
              <View style={{ position: "relative", justifyContent: "center" }}>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  placeholder="Masukkan kata sandi"
                  placeholderTextColor="#9aa3b2"
                  style={{ ...inputStyle, paddingRight: 46 }}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  onPress={() => setShowPassword((v) => !v)}
                  style={{ position: "absolute", right: 12, top: 0, bottom: 0, justifyContent: "center" }}
                >
                  <Feather name={showPassword ? "eye-off" : "eye"} size={18} color="#6b7484" />
                </Pressable>
              </View>
            </View>
            {error && (
              <View
                style={{
                  backgroundColor: "#fef2f2",
                  borderRadius: 12,
                  padding: 12,
                  borderWidth: 1,
                  borderColor: "#fecaca",
                }}
              >
                <T size={12} bold color="#b91c1c">
                  {error.title}
                </T>
                <T size={12} color="#b91c1c" style={{ marginTop: 2 }}>
                  {error.message}
                </T>
                <T size={12} color="#b91c1c" style={{ marginTop: 2 }}>
                  {error.action}
                </T>
              </View>
            )}
            <Button title="Masuk" onPress={submit} busy={busy} />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
