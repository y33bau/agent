# ATRIA CRM

CRM dla biura nieruchomości: klienci, sprawy, oferty, prezentacje, umowy pośrednictwa i dokumenty w jednym miejscu. Działa offline jako PWA na telefonie i komputerze.

## Funkcje

- **Dziś**: zaległe i dzisiejsze kontakty, prezentacje, umowy kończące się w ciągu 14 dni, dokumenty do zebrania i liczby biura.
- **Klienci**: lejek spraw (etap, rola, rejon, nieruchomość, budżet), wyszukiwarka i filtry.
- **Karta klienta 360°**: Zadzwoń, SMS, WhatsApp i e-mail jednym przyciskiem; po telefonie od razu zapis wyniku. Jedna oś czasu z rozmowami, notatkami, wiadomościami, ofertami, dokumentami, prezentacjami i umową.
- **Oferty**: statusy, szkic opisu z AI, eksport oferty do HTML.
- **Prezentacje**: termin łączy oglądającego z ofertą; po prezentacji zapisujesz zainteresowanie, ocenę i opinię. Z opinii powstaje raport dla sprzedającego. Termin zapiszesz do kalendarza (.ics).
- **Kojarzenie**: oferty „Gotowa” i „Opublikowana” dobierane do kryteriów kupującego (rodzaj, rejon, budżet, metraż) i pasujący kupujący przy ofercie. Listę ofert wysyłasz jednym przyciskiem.
- **Umowa i transakcja**: umowa pośrednictwa (wyłączność, numer, okres, prowizja w %) i checklista transakcji od księgi wieczystej do protokołu zdawczo-odbiorczego.
- **Szablony wiadomości** z polami {imię}, {agent}, {biuro}, {oferta}, {lokalizacja}, {cena}, {data}, {dokumenty}, {telefon}. Wysłana wiadomość trafia do historii klienta.
- **RODO**: daty zgód i ich podstawa, usunięcie klienta razem z jego sprawami, ofertami, dokumentami, plikami i prezentacjami.
- **Import leadów** z CSV albo wierszy wklejonych z Excela (np. z bazy leadów z ogłoszeń). Telefony są normalizowane, duplikaty pomijane.
- **Raporty**: lejek leadów z okresu, źródła leadów, tempo pracy, prezentacje i prowizje z 6 miesięcy.
- Powiadomienia, szyfrowana synchronizacja z telefonem, automatyczna i szyfrowana kopia danych oraz ochrona przed wyczyszczeniem pamięci przeglądarki.
- Brak zewnętrznych bibliotek/CDN.

## Publikacja

Statyczna strona GitHub Pages z katalogu głównego. Nie wymaga budowania.
Adres: https://y33bau.github.io/agent/

Dane są zapisane lokalnie w przeglądarce pod kluczem agent_empire_v2. Nie są wysyłane do repozytorium. Eksport zawiera kontakty, więc traktuj plik jako prywatny. Kopię wykonujesz w ustawieniach.

Klucz danych `agent_empire_v2` zostaje bez zmian, żeby wersja 3.0 otworzyła dotychczasowe dane. Pola dawnej warstwy gry (XP, żetony, misje, nagrody, Imperium, Teren) są usuwane przy wczytaniu danych, importu kopii i synchronizacji. Klienci, oferty, prezentacje, umowy i prowizje nie są ruszane. Starsze kopie JSON nadal da się wczytać.

## Uruchomienie i testy

Node.js 22+, bez zależności:

~~~sh
npm ci
npm run check         # składnia
npm run format:check  # Prettier (npm run format poprawia)
npm test              # testy jednostkowe
npm run e2e           # test w przeglądarce (Playwright, wymaga: npx playwright install chromium)
~~~

Testy jednostkowe obejmują logikę CRM, import i walidację danych, wczytywanie danych z wersji z grą, szyfrowanie kopii, widoki z atrapą DOM oraz zgodność wersji i listy plików offline. Test `e2e` uruchamia aplikację w Chromium: dodaje klienta, przechodzi przez widoki, wykonuje automatyczną i szyfrowaną kopię, a potem wczytuje ją z hasłem.

Wersja jest w trzech miejscach: `package.json`, `CACHE` w `sw.js` i `VERSION` w `updates.js`. Test `tests/release.test.js` pilnuje, żeby były takie same, i żeby każdy plik ładowany przez aplikację był w pamięci offline.

PWA offline działa po pierwszym pełnym załadowaniu przez HTTPS. Aktualizacja service workera aktywuje się po zamknięciu starych kart. Przy zmianach podnieś wersję we wszystkich trzech miejscach (patrz wyżej). Telefon i komputer łączy szyfrowana synchronizacja; nie ma kont ani pracy zespołowej.


## Powiadomienia (v2.1)

Ustawienia → Powiadomienia i przypomnienia. Zgoda systemowa jest pytana dopiero po naciśnięciu przycisku. Przypomnienia lokalne działają przy otwartej aplikacji, w wybranych godzinach; nie są push po jej zamknięciu. iPhone wymaga aplikacji dodanej do ekranu początkowego.

Prawdziwy Web Push jest obsługiwany przez service worker i panel połączenia. Wymaga uruchomienia prywatnej usługi z katalogu push-server w repozytorium agent, kluczy VAPID i wpisania jej adresu oraz klucza dostępu. Bez tego aplikacja uczciwie pokazuje, że działa tylko tryb lokalny. Serwer otrzymuje subskrypcję urządzenia i harmonogram, bez treści zadań, kontaktów i prowizji.

## Ochrona danych

Plik `storage-guard.js` przy pierwszym zapisie prosi przeglądarkę o trwałe przechowywanie (`navigator.storage.persist()`). W Ustawieniach pokazuje, czy dane są chronione i kiedy pobrano ostatnią kopię. Gdy kopia jest starsza niż 7 dni, raz dziennie przypomina o niej krótkim komunikatem. Synchronizacja zapamiętuje skrót SHA-256 ostatniego stanu zamiast jego pełnej kopii, więc nie zajmuje drugi raz miejsca w localStorage.

## Automatyczna kopia (v3.0)

Ustawienia → Automatyczna kopia (Chrome lub Edge na komputerze). Wskaż folder, najlepiej wewnątrz OneDrive, Dysku Google albo Dropboksa, a aplikacja sama zapisze plik `atria-crm-auto-RRRR-MM-DD.json` około 20 sekund po zmianie danych, przy ukryciu okna oraz po pierwszym otwarciu danego dnia. Jeden plik na dzień, przechowywane ostatnie 14. Inne pliki w folderze nigdy nie są usuwane. Po ponownym uruchomieniu przeglądarki może być potrzebne jedno kliknięcie „Wznów kopie”, bo przeglądarka wymaga potwierdzenia dostępu do folderu.

Kopie są domyślnie jawne (zawierają dane klientów). „Szyfruj kopie hasłem” włącza AES-GCM z kluczem z hasła (PBKDF2-SHA256, 250 000 iteracji). Przeglądarka zapamiętuje tylko klucz, którego nie da się odczytać, nie samo hasło. Bez hasła nie odzyskasz kopii. „Pobierz kopię zaszyfrowaną” robi to samo jednorazowo. Wczytanie zaszyfrowanego pliku (także z folderu automatycznych kopii) działa w Ustawieniach przez „Wczytaj kopię” i prosi o hasło. Aplikacja nie nadpisze kopii danymi, które sama odrzuca jako uszkodzone.

## Formatowanie

Kod jest formatowany Prettierem (`.prettierrc.json`). Przed commitem uruchom `npm run format`.

## Wygląd

Jasny motyw biurowy jest w `theme.css`, ładowanym po `styles.css`. Kolory zmieniasz w zmiennych na początku pliku (`--accent`, `--ink`, `--bg`). Nawigacja ma pięć pozycji (Dziś, Klienci, Oferty, Kalendarz, Więcej); Raporty, Szablony i Portale są w „Więcej”.
