# Rozpoznawanie ras kotów z wykorzystaniem XAI

Aplikacja webowa umożliwiająca rozpoznawanie ras kotów na podstawie przesłanych zdjęć. System wykorzystuje dwa modele uczenia głębokiego: detektor sprawdzający, czy zdjęcie przedstawia kota, oraz klasyfikator rozpoznający jedną z 20 obsługiwanych ras.

Aplikacja prezentuje trzy najbardziej prawdopodobne wyniki wraz z wartościami prawdopodobieństwa. Dodatkowo wyświetla krótką ciekawostkę dotyczącą najwyżej sklasyfikowanej rasy, a w przypadku niejednoznacznych wyników może przedstawić ostrzeżenie z sugestiami dotyczącymi poprawy jakości zdjęcia. System wykorzystuje również metody wyjaśnialnej sztucznej inteligencji (XAI) – Grad-CAM oraz LIME – pozwalające zobrazować, które obszary zdjęcia miały wpływ na decyzję klasyfikatora. Wyniki można pobrać jako obrazy PNG.

Interfejs umożliwia przesyłanie zdjęć, przeglądanie wyników klasyfikacji, zapoznawanie się z informacjami o rasach, analizowanie wizualnych wyjaśnień działania modelu oraz pobieranie wyników.

## Spis treści

1. [Funkcje](#funkcje)
2. [Jak działa aplikacja](#jak-działa-aplikacja)
3. [Podstrony aplikacji](#podstrony-aplikacji)
4. [Obsługiwane rasy](#obsługiwane-rasy)
5. [Wymagania](#wymagania)
6. [Instalacja](#instalacja)
7. [Uruchomienie](#uruchomienie)
8. [Korzystanie z aplikacji](#korzystanie-z-aplikacji)
9. [API](#api)
10. [Struktura projektu](#struktura-projektu)
11. [Modele](#modele)
12. [Metody XAI](#metody-xai)
13. [Trening i dane](#trening-i-dane)
14. [Wyniki](#wyniki)
15. [Ograniczenia](#ograniczenia)
16. [Rozwiązywanie problemów](#rozwiązywanie-problemów)
17. [Autorzy](#autorzy)

## Funkcje

- Przesyłanie zdjęć kotów w formatach JPG, PNG, WEBP i BMP (maksymalnie 10 MB).
- Podgląd wybranego zdjęcia przed rozpoczęciem analizy.
- Walidacja przesłanego pliku pod względem rozmiaru, formatu i rozdzielczości.
- Weryfikacja, czy przesłane zdjęcie przedstawia kota, za pomocą osobnego modelu binarnego.
- Rozpoznawanie jednej z 20 obsługiwanych ras kotów.
- Prezentacja trzech najbardziej prawdopodobnych ras wraz z wartościami prawdopodobieństwa.
- Wizualizacja obszarów wpływających na decyzję klasyfikatora za pomocą Grad-CAM.
- Lokalna interpretacja wyniku klasyfikacji za pomocą LIME.
- Pobieranie wyników w trzech wariantach: sam Grad-CAM, sam LIME albo zestawienie (wynik top-3 + oryginał + Grad-CAM + LIME) jako jeden obraz PNG.
- Wyświetlanie polskich nazw rozpoznawanych ras.
- Wyświetlanie ciekawostki dotyczącej najwyżej sklasyfikowanej rasy kota.
- Informowanie o niejednoznaczności klasyfikacji, gdy różnica między dwoma najwyższymi wynikami jest niewielka lub pewność pierwszego wyniku jest niska.
- Wyświetlanie wskazówek dotyczących poprawy jakości zdjęcia w przypadku niejednoznacznego wyniku.
- Responsywny interfejs z instrukcją obsługi i katalogiem obsługiwanych ras.

## Jak działa aplikacja

```
przeglądarka                         serwer (FastAPI)
────────────                         ────────────────────────────────────────────
wybór zdjęcia
     │  POST /predict (multipart)
     └───────────────────────────►  1. walidacja pliku (rozmiar, format, rozdzielczość)
                                    2. konwersja do RGB
                                    3. detektor kot / nie-kot ──► brak kota: błąd 422
                                    4. klasyfikator ras ──► top-3
                                    5. Grad-CAM i LIME
     ◄───────────────────────────   6. JSON: top3 + obrazy XAI (base64)
wyświetlenie wyniku
pobranie wyników (PNG, w przeglądarce)
```

Proces rozpoznawania zdjęcia składa się z następujących etapów:

1. **Walidacja pliku** (`backend/main.py`). Plik jest sprawdzany pod względem rozmiaru (maksymalnie 10 MB), formatu oraz rozdzielczości (maksymalnie 25 mln pikseli). Następnie obraz jest konwertowany do formatu RGB.
2. **Detektor kot / nie-kot** (`backend/model_service.py`). Osobny klasyfikator binarny oparty na MobileNetV2 sprawdza, czy zdjęcie przedstawia kota. Zdjęcie przechodzi dalej, jeśli prawdopodobieństwo wykrycia kota wynosi co najmniej 0.75 (`CAT_THRESHOLD`).
3. **Klasyfikator ras**. Model EfficientNetV2B1 analizuje zdjęcie w rozdzielczości 240 × 240 pikseli i przypisuje je do jednej z 20 obsługiwanych ras. Następnie wybierane są trzy klasy o najwyższych wartościach prawdopodobieństwa.
4. **Wyjaśnianie decyzji modelu (XAI)** (`backend/xai/`). Generowane są dwie wizualizacje:
   - Grad-CAM – mapa cieplna wskazująca obszary zdjęcia mające największy wpływ na decyzję modelu.
   - LIME – zaznaczenie fragmentów zdjęcia, które najbardziej przemawiały za wskazaną klasą.
5. **Zwrócenie wyników**. Backend zwraca odpowiedź JSON zawierającą trzy wyniki klasyfikacji oraz obrazy Grad-CAM i LIME zakodowane w formacie base64.
6. **Pobieranie wyników** (`frontend/js/rozpoznawanie.js`). Odbywa się w całości w przeglądarce, bez dodatkowych zapytań do serwera. Obrazy Grad-CAM i LIME są już zawarte w odpowiedzi `/predict`, a zestawienie (wynik + oryginał + Grad-CAM + LIME) jest składane w elemencie `<canvas>` i zapisywane jako PNG.

Nazwy ras są zamieniane na polskie odpowiedniki na podstawie pliku `models/polish_names.json`.

Backend serwuje również frontend, dlatego cała aplikacja działa pod jednym adresem.

### Ocena pewności wyniku

Aplikacja dodatkowo analizuje wartości prawdopodobieństwa dwóch najwyżej sklasyfikowanych ras, aby wykrywać potencjalnie niejednoznaczne wyniki.

Ostrzeżenie jest wyświetlane, gdy spełniony jest co najmniej jeden z warunków:

- **Niewielka różnica między wynikami:** różnica między prawdopodobieństwem pierwszej i drugiej rasy wynosi mniej niż 12 punktów procentowych.
- **Niska pewność klasyfikacji:** prawdopodobieństwo pierwszej rasy jest niższe niż 55%.

W przypadku spełnienia obu warunków komunikat uwzględnia zarówno niską pewność pierwszego wyniku, jak i niewielką różnicę względem drugiego.

Ostrzeżenie zawiera również wskazówki dotyczące przygotowania lepszego zdjęcia, np. zapewnienia dobrego oświetlenia i uniknięcia przeszkód zasłaniających sylwetkę lub pyszczek kota.

Progi są wykorzystywane do informowania użytkownika o potencjalnej niejednoznaczności predykcji. Nie stanowią dodatkowego mechanizmu weryfikacji poprawności rozpoznanej rasy.

## Podstrony aplikacji

Wszystkie strony mają wspólny nagłówek z menu (na wąskich ekranach rozwijanym przyciskiem) i stopkę.

| Strona | Plik | Opis |
|---|---|---|
| Strona główna | `index.html` | Wprowadzenie do aplikacji i przejście do każdej z pozostałych podstron. |
| Instrukcja obsługi | `instrukcja.html` | Opis aplikacji i sposobu korzystania z niej krok po kroku. |
| Dostępne rasy | `rasy.html` | Katalog 20 ras rozpoznawanych przez aplikację. Każda rasa ma przykładowe zdjęcie, krótki opis i informacje o podobnych rasach. Można również wyświetlić szczegóły zawierające ciekawostki oraz źródła informacji. |
| Rozpoznawanie ze zdjęcia | `rozpoznawanie.html` | Główna funkcja aplikacji: wybór zdjęcia, podgląd, wynik top-3, ciekawostka dotycząca najwyżej sklasyfikowanej rasy, ostrzeżenia o niejednoznaczności klasyfikacji, wyjaśnienia XAI (Grad-CAM, LIME) i pobieranie wyników. |

## Obsługiwane rasy

- Kot abisyński
- Amerykański curl
- Kot bengalski
- Kot bombajski
- Kot brytyjski krótkowłosy
- Kot egipski mau
- Kot egzotyczny krótkowłosy
- Maine Coon
- Manx
- Kot norweski leśny
- Kot orientalny krótkowłosy
- Kot perski
- Ragdoll
- Kot rosyjski niebieski
- Szkocki zwisłouchy
- Selkirk Rex
- Kot syjamski
- Snowshoe
- Sfinks
- Turecki van

## Wymagania

- Python 3.12 (dokładnie ta wersja; nowsze, np. 3.13 i 3.14, mogą nie być obsługiwane przez TensorFlow). W Ubuntu 24.04 jest domyślnie.
- System: Linux (testowane na Ubuntu 24.04). Na Windows 10 (22H2) i 11 aplikację uruchamia się w WSL2, patrz „Instalacja”. Natywne uruchomienie w PowerShellu nie jest obsługiwane.
- GPU jest opcjonalne. Projekt był rozwijany na NVIDIA GeForce RTX 2060 (6 GB VRAM) z TensorFlow w WSL2, ale działa też na samym CPU, tylko wolniej (szczególnie LIME, który wykonuje wiele predykcji).
- Około 20 GB wolnego miejsca na zależności i modele.

## Instalacja

### Windows: instalacja WSL2

Na Windowsie aplikacja działa w WSL2, czyli w Linuksie uruchamianym wewnątrz Windowsa. Jeśli używasz Linuksa, przejdź od razu do punktu „Pobranie projektu i zależności”.

1. Otwórz PowerShell jako administrator (prawy przycisk na menu Start → „Terminal (administrator)”) i wpisz:

   ```powershell
   wsl --install -d Ubuntu-24.04 --web-download
   ```

2. Uruchom ponownie komputer, gdy instalator o to poprosi.
3. Po restarcie otworzy się okno Ubuntu (jeśli nie, wyszukaj „Ubuntu 24.04” w menu Start). Poczekaj na dokończenie instalacji i ustaw nazwę użytkownika oraz hasło. Hasło nie wyświetla się podczas pisania, to normalne.
4. W oknie Ubuntu zaktualizuj system i doinstaluj narzędzia:

   ```bash
   sudo apt update && sudo apt upgrade -y
   sudo apt install -y git wget python3-venv python3-pip
   ```

5. Sprawdź wersję Pythona:

   ```bash
   python3 --version
   ```

   Powinno być `Python 3.12.x`.

Dalsze polecenia wykonuj w terminalu Ubuntu, nie w PowerShellu. Projekt sklonuj w katalogu domowym Linuksa (`~`), a nie w `/mnt/c/...`, bo praca na plikach Windowsa z poziomu WSL jest bardzo wolna.

Jeśli masz kartę graficzną NVIDIA i chcesz korzystać z GPU, zainstaluj w systemie Windows aktualny sterownik NVIDIA obsługujący WSL2. Następnie uruchom Ubuntu i sprawdź, czy karta jest wykrywana, wykonując polecenie nvidia-smi. Jeśli polecenie nie działa lub nie wykrywa karty, konieczne może być sprawdzenie konfiguracji WSL2 i sterowników.

GPU jest opcjonalne – aplikacja działa również na CPU, ale
generowanie wyjaśnień LIME może wtedy trwać dłużej.

### Pobranie projektu i zależności

W terminalu Linux / Ubuntu (WSL2):

```bash
cd ~
git clone https://github.com/bartoszlacny/projekt-inzynierski-rasy-kotow-xai
cd projekt-inzynierski-rasy-kotow-xai

python3 -m venv .venv
source .venv/bin/activate

pip install -r requirements.txt
```

Instalacja zależności trwa kilka minut, bo TensorFlow jest duży. Nie przerywaj jej w połowie.

Jeśli `python3 --version` nie pokazuje wersji 3.12 (np. na starszej dystrybucji Linuksa), zainstaluj ją (np. `sudo apt install python3.12 python3.12-venv`) i utwórz środowisko poleceniem `python3.12 -m venv .venv`.

### Pliki modeli

Pliki `class_names.json` i `polish_names.json` są w repozytorium (folder `models/`). Pliki modeli (`.keras`) są dostępne w [wydaniu v1.0](https://github.com/bartoszlacny/projekt-inzynierski-rasy-kotow-xai/releases/tag/v1.0). Pobierz je do folderu `models/`:

| Plik | Opis | Pobieranie |
|---|---|---|
| `cat_detector.keras` | detektor kot / nie-kot (MobileNetV2, 224×224) | [pobierz](https://github.com/bartoszlacny/projekt-inzynierski-rasy-kotow-xai/releases/download/v1.0/cat_detector.keras) |
| `cat_breed_effnetV3_240.keras` | klasyfikator ras (EfficientNetV2B1, 240×240) | [pobierz](https://github.com/bartoszlacny/projekt-inzynierski-rasy-kotow-xai/releases/download/v1.0/cat_breed_effnetV3_240.keras) |
| `class_names.json` | lista 20 ras w kolejności wyjść modelu | w repozytorium |
| `polish_names.json` | polskie nazwy ras wyświetlane w aplikacji (klucz: nazwa z `class_names.json`) | w repozytorium |

Modele można również pobrać bezpośrednio z terminala Ubuntu za pomocą poniższych poleceń. Wykonaj je z głównego folderu projektu:

```bash
wget -P models https://github.com/bartoszlacny/projekt-inzynierski-rasy-kotow-xai/releases/download/v1.0/cat_detector.keras
wget -P models https://github.com/bartoszlacny/projekt-inzynierski-rasy-kotow-xai/releases/download/v1.0/cat_breed_effnetV3_240.keras
```

Przy starcie aplikacja sprawdza, czy liczba wyjść modelu zgadza się z długością `class_names.json`. Plik z nazwami klas musi pochodzić z tego samego treningu co model, inaczej rasy zostałyby po cichu pomylone. Aplikacja sprawdza też, czy `polish_names.json` ma polską nazwę dla każdej rasy z `class_names.json`, i przerywa start z listą brakujących.

## Uruchomienie

Z głównego folderu projektu, w terminalu Linux / Ubuntu (WSL2):

```bash
source .venv/bin/activate
uvicorn backend.main:app --reload
```

Aplikacja jest dostępna pod adresem http://127.0.0.1:8000. Na Windowsie otwórz ten adres w zwykłej przeglądarce Windows, nie trzeba nic dodatkowo konfigurować.

Przy uruchomieniu aplikacji wykonywana jest rozgrzewka obu modeli poprzez przeprowadzenie predykcji na testowym, czarnym obrazie o wymaganym rozmiarze. Dzięki temu pierwsze właściwe zapytanie użytkownika może zostać obsłużone szybciej.

Przy zmianach w kodzie `--reload` restartuje serwer, więc ładowanie modeli powtarza się za każdym razem. Na czas testów obciążających uruchamiaj bez tej opcji:

```bash
uvicorn backend.main:app
```

### Przydatne w WSL2

- Edycja kodu: w terminalu Ubuntu, w folderze projektu, wpisz `code .`. Otworzy się VS Code połączony z WSL (wymaga rozszerzenia „WSL”).
- Pliki projektu w Eksploratorze Windows: w terminalu Ubuntu wpisz `explorer.exe .` albo wejdź w `\\wsl$\Ubuntu-24.04\home\<twoja_nazwa>\`.
- Zatrzymanie serwera: `Ctrl+C` w terminalu.
- Ponowne uruchomienie w kolejnych dniach: otwórz Ubuntu, `cd ~/projekt-inzynierski-rasy-kotow-xai`, `source .venv/bin/activate`, `uvicorn backend.main:app`.

## Korzystanie z aplikacji

### Krok po kroku

1. Otwórz stronę „Rozpoznawanie ze zdjęcia” z menu.
2. Kliknij „Wybierz zdjęcie” i wskaż plik (JPG, PNG, WEBP lub BMP, do 10 MB). Pojawi się podgląd.
3. Kliknij „Rozpoznaj”. Przycisk zmieni się na „Rozpoznaję...” na czas analizy.
4. W sekcji „Wynik” zobaczysz trzy najbardziej prawdopodobne rasy wraz z paskami procentowymi. Dodatkowo wyświetlana jest ciekawostka dotycząca rasy sklasyfikowanej na pierwszym miejscu.
5. Jeśli wynik klasyfikacji jest niejednoznaczny, aplikacja wyświetli dodatkowe ostrzeżenie. Informuje ono o niewielkiej różnicy między dwoma najbardziej prawdopodobnymi wynikami lub niskiej pewności pierwszego wyniku. Ostrzeżenie zawiera również wskazówki dotyczące poprawy jakości przesłanego zdjęcia.
6. W sekcji „Dlaczego ten wynik?” przełączaj się między Grad-CAM i LIME. Obok widać oryginalne zdjęcie i obraz wyjaśnienia.
7. W sekcji „Pobierz wyniki” wybierz, co zapisać (patrz niżej).
8. „Wgraj inne zdjęcie” wraca do wyboru pliku.

Jeśli na zdjęciu nie ma kota, plik jest zbyt duży albo ma niewłaściwy format, aplikacja wyświetli komunikat błędu pod przyciskiem (treść pochodzi z pola `detail` odpowiedzi serwera).

### Pobieranie wyników

Po rozpoznaniu zdjęcia w sekcji „Pobierz wyniki” dostępne są trzy przyciski:

| Przycisk | Zapisywany plik | Zawartość |
|---|---|---|
| Grad-CAM | `gradcam.png` | sama wizualizacja Grad-CAM |
| LIME | `lime.png` | sama wizualizacja LIME |
| Wynik + Grad-CAM + LIME | `wynik.png` | trzy najbardziej prawdopodobne rasy z prawdopodobieństwami oraz trzy obrazy obok siebie: oryginał, Grad-CAM i LIME |

Pliki są generowane w przeglądarce na podstawie odpowiedzi serwera, więc pobieranie nie wymaga ponownego rozpoznawania ani dodatkowych zapytań do API.

### Zrzuty ekranu

#### 1. Strona główna
![Strona główna aplikacji](docs/images/strona_glowna.png)

#### 2. Podgląd obsługiwanych ras
Strona prezentująca 20 ras kotów obsługiwanych przez model. Każda rasa posiada przykładowe zdjęcie, krótki opis oraz informacje o podobnych rasach.

![Podgląd obsługiwanych ras](docs/images/podglad_ras.png)

#### 3. Szczegóły wybranej rasy

Po kliknięciu przycisku „Szczegóły” wyświetlane są dodatkowe informacje o rasie, w tym ciekawostki i źródła, z których pochodzą przedstawione informacje.

![Szczegóły wybranej rasy](docs/images/szczegoly_rasy.png)

#### 4. Przesyłanie zdjęcia do rozpoznania
Użytkownik może wybrać zdjęcie kota bezpośrednio na podstronie „Rozpoznawanie ze zdjęcia”.

![Wybór zdjęcia na podstronie rozpoznawania](docs/images/wybor_zdjecia.png)

#### 5. Rozpoznawanie rasy kota
Po przesłaniu zdjęcia przedstawiającego kota aplikacja wyświetla trzy najbardziej prawdopodobne rasy wraz z przypisanymi im wartościami prawdopodobieństwa.

![Wynik rozpoznawania](docs/images/wynik_rozpoznawania.png)

#### 6. Ciekawostka dotycząca rozpoznanej rasy

Przy wyniku klasyfikacji wyświetlana jest ciekawostka dotycząca najwyżej sklasyfikowanej rasy.

![Ciekawostka dotycząca rozpoznanej rasy](docs/images/ciekawostka_rasy.png)

#### 7. Ostrzeżenie o niejednoznacznym wyniku

Jeżeli prawdopodobieństwo pierwszej rasy jest niższe niż 55% lub różnica między dwoma najwyższymi wynikami jest mniejsza niż 12 punktów procentowych, aplikacja wyświetla ostrzeżenie informujące o potencjalnej niejednoznaczności klasyfikacji oraz wskazówki dotyczące poprawy jakości zdjęcia.

![Ostrzeżenie o niejednoznacznym wyniku](docs/images/ostrzezenie_wyniku.png)

#### 8. Wyjaśnienie wyniku – Grad-CAM
Grad-CAM przedstawia mapę cieplną wskazującą obszary zdjęcia, które miały największy wpływ na przewidywanie modelu.

![Wynik Grad-CAM](docs/images/grad_cam.png)

#### 9. Wyjaśnienie wyniku – LIME
LIME wyróżnia fragmenty obrazu, które miały pozytywny wpływ na przewidywanie wybranej przez model klasy.

![Wynik LIME](docs/images/lime.png)

#### 10. Pobieranie wyników
Pod wyjaśnieniami dostępne są trzy przyciski pobierania: sam Grad-CAM, sam LIME oraz zestawienie z wynikiem klasyfikacji.

![Pobieranie wyników](docs/images/pobieranie_wynikow.png)

#### 11. Zdjęcie nieprzedstawiające kota
Jeżeli przesłane zdjęcie nie przedstawia kota, aplikacja odrzuca je na etapie weryfikacji i wyświetla odpowiedni komunikat. Rozpoznawanie rasy nie jest wtedy wykonywane.

![Komunikat o braku kota na zdjęciu](docs/images/brak_kota.png)

## API

Interaktywna dokumentacja API (Swagger UI) jest dostępna pod adresem:

http://127.0.0.1:8000/docs

### `POST /predict`

Żądanie: `multipart/form-data` z jednym polem `image` (plik). Nazwa pola musi być taka sama w formularzu we frontendzie.

```bash
curl -X POST http://127.0.0.1:8000/predict -F "image=@kot.jpg"
```

Przykładowa poprawna odpowiedź z kodem `200 OK` wygląda następująco:

```json
{
  "top3": [
    { "breed_result": "Rasa 1", "probability": 0.93 },
    { "breed_result": "Rasa 2", "probability": 0.04 },
    { "breed_result": "Rasa 3", "probability": 0.01 }
  ],
  "gradcam": "data:image/png;base64,...",
  "lime": "data:image/png;base64,..."
}
```

Kody błędów (komunikat jest w polu `detail`):

| Kod | Znaczenie |
|---|---|
| 400 | nieobsługiwany format, uszkodzony plik lub zbyt duża rozdzielczość (powyżej 25 mln pikseli) |
| 413 | plik większy niż 10 MB |
| 422 | na zdjęciu nie wykryto kota |
| 500 | nieoczekiwany błąd podczas analizy (szczegóły w logu serwera) |

Pobieranie wyników nie korzysta z osobnego endpointu: obrazy `gradcam` i `lime` z odpowiedzi `/predict` są zapisywane bezpośrednio w przeglądarce.

### `GET /api/breeds-info`

Endpoint zwraca dane o obsługiwanych rasach zapisane w pliku `models/breeds_info.json`. Frontend wykorzystuje je do wyświetlania krótkich opisów, informacji o podobnych rasach oraz szczegółów zawierających ciekawostki i źródła. Dane te są wykorzystywane zarówno w katalogu ras, jak i przy prezentacji wyniku klasyfikacji.

Żądanie:

```bash
curl http://127.0.0.1:8000/api/breeds-info
```

Odpowiedź `200 OK` zawiera dane z pliku `breeds_info.json` w formacie JSON.

Kody błędów:

| Kod | Znaczenie |
|---|---|
| 404 | Nie znaleziono pliku `breeds_info.json`. |
| 500 | Błąd odczytu pliku z danymi o rasach. |

## Struktura projektu

```

projekt-inzynierski-rasy-kotow-xai/
├── backend/
│   ├── main.py                 # aplikacja FastAPI, walidacja pliku, endpoint /predict
│   ├── model_service.py        # ładowanie modeli, detektor kota, klasyfikacja ras
│   └── xai/
│       ├── gradcam.py          # generowanie wyjaśnień Grad-CAM
│       └── lime_explainer.py   # generowanie wyjaśnień LIME
├── frontend/
│   ├── index.html              # strona główna
│   ├── instrukcja.html         # instrukcja obsługi
│   ├── rasy.html               # katalog obsługiwanych ras
│   ├── rozpoznawanie.html      # strona rozpoznawania ras
│   ├── css/
│   │   ├── instrukcja.css
│   │   ├── main.css
│   │   ├── rasy.css
│   │   ├── rozpoznawanie.css
│   │   └── style.css
│   ├── images/                 # zdjęcia ras kotów
│   └── js/
│       ├── menu.js             # obsługa menu nawigacyjnego
│       ├── rasy.js             # obsługa katalogu ras
│       └── rozpoznawanie.js    # wysyłanie zdjęć, wyniki, XAI i pobieranie
├── models/
│   ├── cat_detector.keras      # model kot / nie-kot
│   ├── cat_breed_effnetV3_240.keras # klasyfikator 20 ras
│   ├── breeds_info.json       # opisy i ciekawostki o rasach
│   ├── class_names.json        # nazwy klas modelu
│   └── polish_names.json       # polskie nazwy ras
├── docs/
│   └── images/                 # zrzuty ekranu do README
├── .gitignore
├── requirements.txt
└── README.md

```

Repozytorium zawiera wyłącznie aplikację. Skrypty treningowe i testowe oraz zbiory zdjęć nie są jego częścią.

## Modele

Aplikacja wykorzystuje dwa niezależne modele sieci neuronowych.

### Detektor kot / nie-kot

- Architektura: MobileNetV2 z wagami wstępnie wytrenowanymi na zbiorze ImageNet.
- Zadanie: klasyfikacja binarna – rozpoznawanie, czy zdjęcie przedstawia kota.
- Rozmiar wejściowy: 224 × 224 piksele.
- Próg akceptacji: `CAT_THRESHOLD = 0.75`.
- Wynik poniżej ustalonego progu powoduje odrzucenie zdjęcia.

### Klasyfikator ras

- Architektura: EfficientNetV2B1 z wykorzystaniem transfer learningu.
- Zadanie: klasyfikacja zdjęcia do jednej z 20 obsługiwanych ras.
- Rozmiar wejściowy: 240 × 240 pikseli.
- Wynik: trzy klasy o najwyższym prawdopodobieństwie wraz z wartościami procentowymi.
- Polskie nazwy ras są pobierane z pliku `polish_names.json`.

## Metody XAI

Do interpretacji wyników klasyfikacji wykorzystano dwie metody wyjaśnialnej sztucznej inteligencji:

- **Grad-CAM (Gradient-weighted Class Activation Mapping)** – generuje mapę cieplną przedstawiającą obszary zdjęcia mające największy wpływ na decyzję modelu. Mapa jest nakładana na oryginalne zdjęcie.
- **LIME (Local Interpretable Model-agnostic Explanations)** – dzieli obraz na mniejsze obszary (superpiksele), a następnie analizuje ich wpływ na wynik klasyfikacji. Najważniejsze obszary są wyróżniane na zdjęciu.

Obie metody generują wyjaśnienia dla klasy wskazanej przez model jako najbardziej prawdopodobna.

### Parametry metod XAI

| Parametr | Wartość domyślna |
|---|---:|
| Grad-CAM – przezroczystość mapy (`alpha`) | 0.4 |
| LIME – liczba próbek (`num_samples`) | 500 |
| LIME – liczba segmentów (`n_segments`) | 40 |
| LIME – liczba zaznaczonych obszarów (`num_features`) | 5 |
| LIME – rozmiar partii predykcji (`BATCH_SIZE`) | 64 |

## Trening i dane

Kod treningowy, skrypty do oceny walidacji i zbiory zdjęć nie są w repozytorium. Aplikacja korzysta z gotowych modeli umieszczonych w `models/`. Przebieg treningu, użyte dane, eksperymenty i ich wyniki opisano w dokumentacji projektowej.

W skrócie:

- **Klasyfikator ras:** EfficientNetV2B1 z wagami ImageNet, wejście 240×240, trening dwufazowy (głowa klasyfikacyjna, potem fine-tuning ostatnich warstw bazy), augmentacja danych, label smoothing.
- **Detektor kot / nie-kot:** MobileNetV2 z wagami ImageNet jako klasyfikator binarny, trenowany na zdjęciach kotów i zdjęciach bez kotów (zwierzęta, ludzie, miejsca, przedmioty), z podziałem na zbiory train, val i test.

## Wyniki

### Ewaluacja na zbiorze testowym

Wyniki detektora kot / nie-kot uzyskane podczas ewaluacji na zbiorze testowym przy progu 0.5:

| Metryka | Wynik |
|---|---:|
| Accuracy | 99.43% |
| Precision (kot) | 99.02% |
| Recall (kot) | 99.51% |
| Specificity (nie-kot) | 99.37% |

Klasyfikator ras oceniono na zbiorze testowym liczącym 1055 zdjęć, z test-time augmentation (TTA), czyli uśrednieniem predykcji dla zdjęcia i jego lustrzanego odbicia. Aplikacja wykonuje pojedynczą predykcję, bez TTA.

| Metryka | Wynik |
|---|---:|
| Accuracy | 85.12% |
| Precision (macro) | 86.12% |
| Recall (macro) | 85.18% |
| F1-score (macro) | 85.19% |

Najlepiej rozpoznawane rasy (F1-score) to Sfinks (0.98), kot orientalny krótkowłosy (0.96) i szkocki zwisłouchy (0.93), a najsłabiej Manx (0.70), kot brytyjski krótkowłosy (0.72) i kot bengalski (0.76).


### Testy na zbiorach zewnętrznych

Dodatkowo detektor został sprawdzony na niezależnych zbiorach zdjęć przy progu akceptacji 0.75, wykorzystywanym również w aplikacji.

**Przepuszczanie zdjęć kotów:**

| Zbiór | Poprawnie zaakceptowane | Skuteczność |
|---|---:|---:|
| Losowe zdjęcia kotów | 3921 / 4000 | 98.0% |

**Odrzucanie zdjęć nieprzedstawiających kotów:**

| Zbiór | Poprawnie odrzucone | Skuteczność |
|---|---:|---:|
| Inne gatunki zwierząt | 24426 / 24588 | 99.3% |
| Zdjęcia jedzenia | 1499 / 1500 | 99.9% |
| Losowe zdjęcia | 2202 / 2248 | 98.0% |

W trakcie projektu porównano trzy podejścia do walidacji kot / nie-kot: MobileNetV2 z klasami ImageNet, detektor YOLO26n (COCO) oraz dotrenowany klasyfikator binarny. Wybrano ostatnie, bo przy zbliżonej czułości miało wyraźnie wyższą swoistość i dobrze radziło sobie z rasami nietypowymi (Sphynx, Oriental Shorthair) oraz z dużymi kotami (tygrys, lew).

## Ograniczenia

- Klasyfikator rozpoznaje wyłącznie 20 ras uwzględnionych w zbiorze treningowym. Koty innych ras lub koty nierasowe mogą zostać przypisane do jednej z dostępnych klas.
- Wynik klasyfikacji nie stanowi gwarancji poprawnego rozpoznania rasy. Model może popełniać błędy w przypadku podobnych wizualnie ras.
- Jakość klasyfikacji zależy od jakości zdjęcia, oświetlenia, widoczności kota oraz jego ułożenia.
- Detektor kot / nie-kot może błędnie odrzucić zdjęcie przedstawiające kota lub zaakceptować zdjęcie, na którym nie ma prawdziwego kota, np. przedstawiające figurkę, pluszową zabawkę lub ilustrację przypominającą kota.
- Metody Grad-CAM i LIME przedstawiają przybliżone wyjaśnienia działania modelu. Nie gwarantują wskazania rzeczywistych cech, na podstawie których rozpoznawana jest rasa.
- Wyświetlane ostrzeżenia o niejednoznaczności wyniku opierają się na wartościach prawdopodobieństwa zwracanych przez model. Nie stanowią gwarancji wykrycia każdej błędnej klasyfikacji.
- LIME wykonuje wiele dodatkowych predykcji, dlatego jego działanie może być czasochłonne, szczególnie na procesorze CPU.
- Pobrane wyniki są zapisywane wyłącznie jako obrazy PNG (bez wariantu PDF), a wynik zbiorczy powstaje w przeglądarce, więc wymaga przeglądarki obsługującej element `<canvas>`.
- Aplikacja jest przeznaczona do pracy lokalnej. Nie posiada uwierzytelniania użytkowników ani mechanizmu ograniczania liczby zapytań.

## Rozwiązywanie problemów

| Objaw | Rozwiązanie |
|---|---|
| Błąd przy starcie o braku pliku modelu | Sprawdź, czy oba pliki `.keras` są w folderze `models/`. |
| `ModuleNotFoundError` | Aktywuj środowisko: `source .venv/bin/activate`, i sprawdź, czy wykonano `pip install -r requirements.txt`. |
| `Address already in use` | Port 8000 jest zajęty. Zamknij poprzedni serwer lub uruchom z opcją `--port 8001`. |
| `Failed to fetch` w przeglądarce | Sprawdź w terminalu, czy serwer nadal działa i czy nie zabrakło pamięci. |
| `ValueError: Brak polskich nazw dla: ...` | Dopisz brakujące rasy do `models/polish_names.json`, z nazwami identycznymi jak w `class_names.json`. |
| Zdjęcia kotów są często odrzucane | Użyj wyraźniejszego zdjęcia. Próg detektora to `CAT_THRESHOLD` w `backend/model_service.py`. |
| Analiza trwa długo | LIME przetwarza 500 próbek, co na samym CPU zajmuje więcej czasu. |
## Autorzy

- Bartosz Łacny
- Dominik Czechowicz
- Kacper Majerski