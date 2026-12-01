import numpy as np
import tensorflow as tf
from tensorflow import keras
from matplotlib import colormaps
from PIL import Image

# Na stronie (Bartek)
from ..model_service import model, IMG_SIZE

# Lokalnie
#IMG_SIZE = (240, 240)
#MODEL_PATH = 'cat_breed_effnetV3_240.keras'

#print("Ładowanie modelu...")
#model = tf.keras.models.load_model(MODEL_PATH, safe_mode=False)


def _find_feature_layer():
    for layer in reversed(model.layers):
        shape = getattr(layer, "output", None)
        if shape is not None and len(layer.output.shape) == 4:
            return layer
    raise ValueError("Nie znaleziono warstwy z mapą cech 4D w modelu.")


_feature_layer = _find_feature_layer()
_layers = [l for l in model.layers if not isinstance(l, keras.layers.InputLayer)]


def _forward(x):
    conv_out = None
    for layer in _layers:
        x = layer(x, training=False)
        if layer is _feature_layer:
            conv_out = x
    return conv_out, x


def gradcam(image, alpha=0.4):
    x = tf.convert_to_tensor(
        np.expand_dims(np.array(image.resize(IMG_SIZE), dtype="float32"), axis=0)
    )

    with tf.GradientTape() as tape:
        conv_out, preds = _forward(x)
        score = preds[:, tf.argmax(preds[0])]

    grads = tape.gradient(score, conv_out)
    weights = tf.reduce_mean(grads, axis=(1, 2))
    cam = tf.reduce_sum(conv_out * weights[:, None, None, :], axis=-1)[0]
    cam = tf.nn.relu(cam).numpy()
    cam = cam / (cam.max() + 1e-8)

    heat = Image.fromarray(np.uint8(cam * 255)).resize(image.size, Image.BILINEAR)
    colored = (colormaps["jet"](np.asarray(heat) / 255.0)[..., :3] * 255).astype("uint8")
    overlay = (1 - alpha) * np.asarray(image, dtype="float32") + alpha * colored
    return Image.fromarray(overlay.astype("uint8"))


# Test uruchomienia lokalnie
"""
import json

if __name__ == "__main__":
    CLASS_NAMES_PATH = 'class_names.json'

    # Ładowanie nazw klas z pliku JSON
    class_names = []
    try:
        with open(CLASS_NAMES_PATH, 'r', encoding='utf-8') as f:
            loaded_data = json.load(f)
            if isinstance(loaded_data, list):
                class_names = loaded_data
            else:
                sorted_keys = sorted(loaded_data.keys(), key=lambda x: int(x) if x.isdigit() else x)
                class_names = [loaded_data[k] for k in sorted_keys]
    except FileNotFoundError:
        print(f"[OSTRZEŻENIE] Nie znaleziono pliku {CLASS_NAMES_PATH}. Nazwy ras będą zastąpione indeksami.")

    img_path = input("Podaj ścieżkę do zdjęcia kota do testu Grad-CAM: ").strip('"\' ')

    try:
        pil_img = Image.open(img_path)

        # Top 3 wyników
        img_resized = pil_img.convert("RGB").resize(IMG_SIZE)
        x_pred = tf.keras.applications.efficientnet_v2.preprocess_input(
            np.expand_dims(np.array(img_resized, dtype="float32"), axis=0)
        )
        preds = model.predict(x_pred, verbose=0)[0]

        # Pobranie 3 najwyższych wartości
        top_3_indices = np.argsort(preds)[::-1][:3]

        print("\n--- TOP 3 PREDYKCJE MODELU ---")
        for i, idx in enumerate(top_3_indices, 1):
            conf = float(preds[idx]) * 100
            breed_name = class_names[idx] if idx < len(class_names) else f"Klasa {idx}"
            print(f"{i}. {breed_name} — {conf:.2f}%")
        print("------------------------------\n")

        print("Generowanie mapy Grad-CAM...")
        result_img = gradcam(pil_img)

        print("Gotowe! Otwieram obrazek...")
        result_img.show()

    except Exception as e:
        print(f"Wystąpił błąd: {e}")
"""
