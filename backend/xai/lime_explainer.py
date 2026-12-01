import logging
import time

import numpy as np
import tensorflow as tf
from PIL import Image
from lime import lime_image
from scipy import ndimage as ndi
from skimage.segmentation import slic

from ..model_service import model, IMG_SIZE

logger = logging.getLogger(__name__)

BATCH_SIZE = 64
MAX_OUTPUT_SIDE = 1024

_w, _h = IMG_SIZE
_infer = tf.function(lambda x: model(x, training=False),
                     input_signature=[tf.TensorSpec([None, _h, _w, 3], tf.float32)])
_infer(tf.zeros([1, _h, _w, 3], tf.float32))

_explainer = lime_image.LimeImageExplainer(random_state=42)


def _predict_fn(images):
    x = np.array(images, dtype=np.float32)
    return np.concatenate([_infer(x[i:i + BATCH_SIZE]).numpy() for i in range(0, len(x), BATCH_SIZE)])


def lime(image, num_samples=500, n_segments=40, compactness=10, num_features=5,
         dim_rest=0.55, desaturate_rest=True, line_color=(1.0, 0.9, 0.0), hide_color=0, seed=42):

    original = image.convert("RGB")
    img_np = np.array(original.resize(IMG_SIZE), dtype=np.uint8)

    pred = int(np.argmax(_predict_fn(img_np[None])[0]))

    t0 = time.time()
    explanation = _explainer.explain_instance(
        img_np,
        classifier_fn=_predict_fn,
        labels=(pred,),
        top_labels=None,
        hide_color=hide_color,
        num_samples=num_samples,
        batch_size=BATCH_SIZE,
        segmentation_fn=lambda im: slic(im, n_segments=n_segments, compactness=compactness, sigma=1),
        random_seed=seed,
    )
    logger.info("LIME: %d próbek w %.1f s", num_samples, time.time() - t0)

    positive = sorted((sw for sw in explanation.local_exp[pred] if sw[1] > 0), key=lambda sw: -sw[1])
    top_ids = [sid for sid, _ in positive[:num_features]]
    if not top_ids:
        logger.warning("LIME: brak superpikseli o dodatniej wadze - wynik bez zaznaczeń")

    original = original.copy()
    original.thumbnail((MAX_OUTPUT_SIDE, MAX_OUTPUT_SIDE), Image.LANCZOS)

    small = np.isin(explanation.segments, top_ids).astype(np.uint8)
    selected = np.array(Image.fromarray(small).resize(original.size, Image.NEAREST), dtype=bool)

    img = np.asarray(original, dtype=np.float32) / 255.0
    bg = img.mean(axis=2, keepdims=True).repeat(3, axis=2) if desaturate_rest else img
    canvas = np.where(selected[..., None], img, bg * dim_rest)

    thick = max(1, round(max(original.size) / 450))
    canvas[selected & ~ndi.binary_erosion(selected, iterations=thick, border_value=1)] = line_color

    return Image.fromarray((canvas.clip(0, 1) * 255).astype(np.uint8))