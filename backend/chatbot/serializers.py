from rest_framework import serializers


class ChatHistoryMessageSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=("user", "assistant"))
    content = serializers.CharField(
        max_length=4000,
        allow_blank=False,
        trim_whitespace=False,
    )


class ChatRequestSerializer(serializers.Serializer):
    message = serializers.CharField(
        required=True,
        allow_blank=False,
        max_length=4000,
        trim_whitespace=True,
    )
    conversation_history = ChatHistoryMessageSerializer(
        many=True,
        required=False,
        allow_empty=True,
        max_length=20,
    )