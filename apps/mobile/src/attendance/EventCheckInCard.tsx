import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { monthOf } from '../calendar/calendar-grid';
import { fetchEvents, type CalendarEvent } from '../calendar/events-query';
import { RENK } from '../giris/tema';
import { fetchEventAttendance, type AttendanceStatus } from '../gunluk/event-attendance-query';
import { FONT } from '../theme/fonts';
import { useSectionData } from '../today/today-refresh';
import TodaySection from '../today/TodaySection';
import Text from '../ui/AppText';
import GlassButton from '../ui/glass/GlassButton';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';

type TodayEvent = CalendarEvent & { status: AttendanceStatus | null };

/**
 * Bugün ekranında etkinlik günü kartı (revizyon task 28): bugün etkinlik varsa takvimin üstünde öne çıkar ve "QR okut"
 * düğmesiyle katılım ekranını açar. Katılımı kaydedilmiş etkinlikte düğme yerine "Katıldın" görünür. Etkinlik yoksa
 * yer kaplamaz; yükleme başarısızsa da sessizce gizlenir (etkinlik takvimde ayrıca görünür), hata kaydedilir.
 */
export default function EventCheckInCard({ today }: { today: string }) {
  const load = useCallback(async (): Promise<TodayEvent[]> => {
    const month = monthOf(today);
    const [events, attendance] = await Promise.all([fetchEvents(month), fetchEventAttendance(month)]);
    return events.filter((event) => event.day === today).map((event) => ({ ...event, status: attendance.get(event.id) ?? null }));
  }, [today]);
  const { data, reload } = useSectionData(load);

  // Okutma ekranından dönünce "Katıldın" hemen görünsün; ilk odakta zaten yükleniyor.
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focused.current) reload();
      focused.current = true;
    }, [reload]),
  );

  const events = data ?? [];
  if (events.length === 0) return null;

  return (
    <TodaySection testID="today-event-checkin">
      {events.map((event) => {
        const attended = event.status === 'attended' || event.status === 'online';
        return (
          <GlassView key={event.id} radius={24} style={[styles.card, !attended && styles.cardActive]}>
            <View style={styles.row}>
              <View style={[styles.badge, attended && styles.badgeDone]}>
                <Icon name={attended ? 'check' : 'qr'} color={attended ? '#23955A' : RENK.turuncuUstu} size={24} bold={attended} />
              </View>
              <View style={styles.texts}>
                <Text style={styles.kicker}>Bugün etkinlik var · {event.timeRange}</Text>
                <Text style={styles.title} numberOfLines={2}>
                  {event.title}
                </Text>
              </View>
            </View>
            {attended ? (
              <View style={styles.done} accessible accessibilityLabel="Bu etkinliğe katılımın kaydedildi">
                <Icon name="check" color="#23955A" size={16} bold />
                <Text style={styles.doneText}>Buradasın · katılımın kaydedildi</Text>
              </View>
            ) : (
              <>
                <Text style={styles.body}>Alana gelince ekrandaki QR’ı okut, katılımın kaydedilsin.</Text>
                <GlassButton
                  testID={`event-checkin-${event.id}`}
                  label="QR okut"
                  height={52}
                  onPress={() => router.push({ pathname: '/scan', params: { event: event.title } })}
                  icon={<Icon name="qr" color={RENK.turuncuUstu} size={20} />}
                />
              </>
            )}
          </GlassView>
        );
      })}
    </TodaySection>
  );
}

const styles = StyleSheet.create({
  card: { padding: 18, gap: 12 },
  cardActive: { borderWidth: 1.5, borderColor: RENK.turuncuAcik },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  badge: { width: 48, height: 48, borderRadius: 16, backgroundColor: RENK.turuncuAcik, alignItems: 'center', justifyContent: 'center' },
  badgeDone: { backgroundColor: '#E2F4EA' },
  texts: { flex: 1, gap: 2 },
  kicker: { fontFamily: FONT.semibold, fontSize: 13, lineHeight: 18, color: RENK.turuncuKoyu },
  title: { fontFamily: FONT.bold, fontSize: 18, lineHeight: 24, color: RENK.metin },
  body: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: RENK.ikincil },
  done: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  doneText: { fontFamily: FONT.semibold, fontSize: 14, color: '#23955A' },
});
