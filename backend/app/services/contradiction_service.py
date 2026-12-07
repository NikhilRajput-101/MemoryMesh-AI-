
import re


def normalize(value):

    return " ".join(
        str(value).strip().casefold().split()
    )


def same_entity_attribute(old, new):

    return (
        normalize(old.entity) == normalize(new.entity)
        and
        normalize(old.attribute) == normalize(new.attribute)
    )


def compare_memories(old, new):

    if not same_entity_attribute(old, new):
        return "unrelated"

    if normalize(old.context) != normalize(new.context):
        return "context_difference"

    if normalize(old.value) == normalize(new.value):
        return "duplicate"

    return "potential_contradiction"


def explicit_transition(raw_text, old_value, new_value):

    text = normalize(raw_text)

    # Avoid treating hypothetical or negated updates
    # as confirmed changes.
    if re.search(
        r"\b(not|never|might|may|could|planned|if)\b",
        text
    ):
        return False

    old = re.escape(normalize(old_value))
    new = re.escape(normalize(new_value))

    pattern = (
        r"\b(upgraded|migrated|updated|changed|switched)"
        r"\s+from\b"
        rf".{{0,80}}?(?<!\w){old}(?!\w|\.\d)"
        r".{0,40}?\bto\b"
        rf".{{0,80}}?(?<!\w){new}(?!\w|\.\d)"
    )

    return bool(re.search(pattern, text))
