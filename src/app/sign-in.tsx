import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from '../components/Logo';
import { Panda } from '../components/Panda';
import { Btn, Field, Note, Txt } from '../components/ui';
import { api } from '../data';
import { useAct } from '../data/hooks';
import { phMobile } from '../lib/format';
import { c } from '../theme';

export default function SignIn() {
  const i = useSafeAreaInsets();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState('');
  const send = useAct(api.sendCode, () => setSent(phMobile(phone)));
  const verify = useAct(api.verifyCode);
  const google = useAct(api.signInWithGoogle);
  const start = () => { const n = phMobile(phone); if (!n) return setError('Check the number. It needs 11 digits, like 0917 555 0142.'); setError(''); send.run(n); };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style="light" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: i.bottom + 24 }}>
        <View style={{ backgroundColor: c.teal, paddingTop: i.top + 32, alignItems: 'center', gap: 16, overflow: 'hidden', paddingBottom: 24 }}>
          <View style={{ position: 'absolute', left: 24, right: 24, top: -20, bottom: 40, borderWidth: 3, borderColor: 'rgba(255,255,255,.3)', borderRadius: 4 }} />
          <Logo /><Panda pose="wave" width={200} />
        </View>
        <View style={{ padding: 16, paddingTop: 24, gap: 16 }}>
          <Txt k="m">Tap in, then play. No whiteboard.</Txt>
          {api.demo ? (
            <><Note icon="info" title="Demo mode" text="You’ll play as Ren in a made-up club night. No account needed." /><Btn title="Start the demo" onPress={() => google.run()} /></>
          ) : sent ? (
            <>
              <Field label="6-digit code" help={`Sent to ${sent}`} value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="sms-otp" textContentType="oneTimeCode" maxLength={6} autoFocus />
              <Btn title="Sign in" busy={verify.busy} disabled={code.length < 6} onPress={() => verify.run(sent, code)} />
              <Btn title="Use another number" kind="secondary" onPress={() => { setSent(null); setCode(''); }} />
            </>
          ) : (
            <>
              <Field label="Mobile number" placeholder="09XX XXX XXXX" help="We’ll text you a code." error={error} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
              <Btn title="Text me a code" busy={send.busy} onPress={start} />
              <Btn title="Continue with Google" kind="secondary" busy={google.busy} onPress={() => google.run()} />
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
