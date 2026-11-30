from django.contrib import admin
from .models import Conversation, ChatMessage


class ChatMessageInline(admin.TabularInline):
    model = ChatMessage
    extra = 0
    readonly_fields = ("id", "role", "content", "created_at")


@admin.register(Conversation)
class ConversationAdmin(admin.ModelAdmin):
    list_display = ("title", "user_id", "id", "created_at", "updated_at")
    search_fields = ("title", "user_id", "id")
    list_filter = ("created_at", "updated_at")
    inlines = [ChatMessageInline]


@admin.register(ChatMessage)
class ChatMessageAdmin(admin.ModelAdmin):
    list_display = ("conversation", "role", "short_content", "created_at")
    search_fields = ("content", "conversation__id", "conversation__user_id")
    list_filter = ("role", "created_at")

    def short_content(self, obj):
        return obj.content[:50]
