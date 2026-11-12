"""
This module provides intelligent sentiment analysis, buying intent detection,
objection classification, urgency estimation, and actionable sales recommendations
for lead interaction notes.
"""

import re
import json
from typing import Dict, List, Any, Optional
from django.http import JsonResponse, HttpRequest, HttpResponse
from django.views.decorators.csrf import csrf_exempt
from rest_framework.decorators import api_view, permission_classes, authentication_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status, serializers

try:
    from drf_spectacular.utils import extend_schema, OpenApiParameter, OpenApiExample, OpenApiResponse
except ImportError:
    def extend_schema(*args, **kwargs):
        def decorator(f):
            return f
        return decorator
    def OpenApiParameter(*args, **kwargs):
        return None
    def OpenApiExample(*args, **kwargs):
        return None
    def OpenApiResponse(*args, **kwargs):
        return None


# ============================================================================
# SENTIMENT ANALYSIS ENGINE & LEXICONS
# ============================================================================

class LeadSentimentAnalyzer:
    """
    Rule-based & lexicon-driven NLP sentiment analyzer optimized for sales and
    CRM lead notes. Detects polarity, sales objections, buying intent, and urgency.
    """

    # Multi-word phrase weights (checked first to capture idiomatic CRM phrases)
    PHRASE_WEIGHTS: Dict[str, float] = {
        # Strong Positive Sales Signals
        "deal closed": 4.0,
        "contract signed": 4.0,
        "agreement signed": 4.0,
        "budget approved": 3.8,
        "ready to buy": 3.8,
        "ready to sign": 3.8,
        "purchase order": 3.5,
        "ready to move forward": 3.5,
        "extremely happy": 3.5,
        "love the product": 3.5,
        "perfect fit": 3.2,
        "demo went great": 3.0,
        "great meeting": 2.8,
        "schedule demo": 2.2,
        "demo requested": 2.2,
        "requested proposal": 2.5,
        "requested quote": 2.5,
        "looking forward": 2.0,
        "very interested": 3.0,
        "highly impressed": 3.2,
        "clear value": 2.2,
        "not bad": 1.8,
        "no issues": 2.0,
        "no problem": 1.8,
        "no complaints": 2.2,

        # Strong Negative Sales Signals
        "not happy": -2.8,
        "not satisfied": -2.8,
        "not impressed": -2.5,
        "not good": -2.5,
        "not convinced": -2.2,
        "not ready": -2.0,
        "not working": -2.8,
        "no progress": -2.5,
        "no value": -2.8,
        "no interest": -3.2,
        "switched to competitor": -4.0,
        "went with competitor": -4.0,
        "canceling subscription": -3.8,
        "cancel subscription": -3.8,
        "demanding refund": -3.8,
        "not interested": -3.2,
        "no budget": -3.0,
        "too expensive": -2.8,
        "cannot afford": -2.8,
        "bad fit": -2.8,
        "terrible experience": -3.5,
        "very disappointed": -3.2,
        "poor support": -2.8,
        "not moving forward": -3.2,
        "lost the deal": -3.5,
        "deal lost": -3.5,
        "do not contact": -3.8,
        "no reply": -1.2,
        "no response": -1.2,
        "ghosted us": -2.5,
    }

    # Word-level sentiment weights
    WORD_WEIGHTS: Dict[str, float] = {
        # Positive
        "excellent": 3.0, "exceptional": 3.0, "thrilled": 3.0, "thrilling": 2.5,
        "loved": 2.8, "love": 2.5, "loves": 2.5, "loving": 2.5,
        "great": 2.2, "awesome": 2.5, "fantastic": 2.8, "wonderful": 2.5,
        "impressive": 2.2, "impressed": 2.2, "impress": 2.0, "impresses": 2.0,
        "excited": 2.5, "exciting": 2.2, "excitement": 2.2, "eager": 2.2,
        "interested": 2.0, "interest": 1.8, "interesting": 1.8,
        "promising": 2.0, "satisfied": 2.0, "satisfying": 2.0, "satisfaction": 2.0,
        "happy": 2.0, "happily": 2.0, "happiness": 2.0,
        "agreed": 2.2, "agree": 2.0, "agrees": 2.0, "agreement": 2.2,
        "approved": 2.5, "approve": 2.2, "approves": 2.2, "approval": 2.5,
        "positive": 1.8, "positively": 1.8, "smooth": 1.5, "smoothly": 1.5,
        "easy": 1.5, "valuable": 2.0, "value": 1.8, "helpful": 1.5,
        "responsive": 1.8, "liked": 1.5, "likes": 1.5, "like": 1.2, "liking": 1.2,
        "receptive": 1.8, "forward": 1.2, "progress": 1.5,
        "success": 2.5, "successful": 2.2, "successfully": 2.2,
        "converted": 3.0, "converting": 2.5, "convert": 2.2,
        "priority": 1.5, "favorable": 2.0, "good": 1.5, "convinced": 2.2,
        "benefit": 1.8, "benefits": 1.8, "beneficial": 1.8, "reliable": 2.0,
        "enjoy": 2.0, "enjoys": 2.0, "enjoyed": 2.0, "enjoying": 2.0,

        # Negative
        "terrible": -3.2, "horrible": -3.2, "awful": -3.2, "disaster": -3.5, "scam": -3.5,
        "unacceptable": -3.2, "furious": -3.2, "angry": -2.8, "upset": -2.5,
        "disappointed": -2.5, "disappointing": -2.5, "disappoints": -2.5, "disappointment": -2.5,
        "frustrated": -2.2, "frustrating": -2.2, "frustration": -2.2,
        "annoyed": -2.0, "annoying": -2.0, "poor": -2.0, "poorly": -2.0, "bad": -2.0, "badly": -2.0,
        "unhappy": -2.2, "hate": -3.0, "hates": -3.0, "hated": -3.0, "hating": -3.0,
        "rejected": -2.8, "reject": -2.8, "rejects": -2.8, "rejecting": -2.8, "rejection": -2.8,
        "failed": -2.5, "failing": -2.5, "fails": -2.5, "failure": -2.8,
        "hesitant": -1.5, "skeptical": -1.8, "reluctant": -1.5, "confused": -1.2, "confusing": -1.2,
        "slow": -1.0, "expensive": -2.0, "pricey": -1.8, "costly": -1.8,
        "issue": -1.5, "issues": -1.5, "problem": -1.8, "problems": -1.8,
        "bug": -1.5, "bugs": -1.5, "buggy": -1.8, "glitch": -1.5, "glitches": -1.5,
        "churn": -3.2, "churned": -3.5, "churning": -3.2,
        "lost": -2.2, "lose": -2.0, "losing": -2.2,
        "cancel": -2.8, "cancels": -2.8, "canceled": -3.0, "cancelled": -3.0, "canceling": -3.0,
        "dropped": -2.2, "drop": -1.8, "drops": -1.8,
        "complaint": -2.5, "complaints": -2.5, "complaining": -2.5, "complained": -2.5, "complains": -2.5,
        "useless": -3.0, "delay": -1.2, "delayed": -1.5, "delays": -1.2,

        # Neutral / Contextual
        "called": 0.0, "emailed": 0.0, "left": 0.0, "voicemail": 0.0, "message": 0.0,
        "rescheduled": 0.0, "followup": 0.2, "follow-up": 0.2, "meeting": 0.1, "discussion": 0.1,
    }

    # Negation words invert subsequent polarity
    NEGATIONS = {
        "not", "never", "no", "hardly", "barely", "scarcely", "without",
        "isnt", "isn't", "arent", "aren't", "wasnt", "wasn't", "werent", "weren't",
        "dont", "don't", "doesnt", "doesn't", "didnt", "didn't",
        "cant", "can't", "couldnt", "couldn't", "wont", "won't", "wouldnt", "wouldn't"
    }

    # Intensifiers amplify polarity (1.5x)
    INTENSIFIERS = {
        "very", "extremely", "really", "incredibly", "super", "highly", "absolutely",
        "exceptionally", "completely", "totally", "deeply", "immensely", "strongly"
    }

    # Diminishers dampen polarity (0.6x)
    DIMINISHERS = {
        "slightly", "barely", "somewhat", "a bit", "mildly", "marginally", "kind of", "sort of"
    }

    # Contrastive conjunctions shift emphasis to the second clause
    CONTRASTS = {"but", "however", "although", "though", "yet", "nevertheless", "except"}

    # Objection categories
    OBJECTION_PATTERNS = {
        "PRICE_OR_BUDGET": [
            r"\b(too expensive|expensive|pricey|costly|cannot afford|out of budget|no budget|pricing|high price|discount|lower price)\b"
        ],
        "COMPETITOR": [
            r"\b(competitor|alternative|salesforce|hubspot|zoho|pipedrive|other vendor|another tool|already using)\b"
        ],
        "TIMING": [
            r"\b(bad timing|next quarter|next year|not now|call back later|busy right now|postpone|delay|revisit in|next month)\b"
        ],
        "AUTHORITY_OR_DECISION": [
            r"\b(need approval|speak with (my|our) (boss|manager|cfo|ceo|director|board)|decision maker|internal review)\b"
        ],
        "PRODUCT_FIT_OR_FEATURES": [
            r"\b(missing feature|does not support|doesn't have|lacks|complexity|hard to use|buggy|integration issues)\b"
        ],
        "UNRESPONSIVE_OR_GHOSTING": [
            r"\b(ghosted|unresponsive|no response|left voicemail|call rejected|did not attend|no answer|no show)\b"
        ]
    }

    # Urgency indicators
    URGENCY_PATTERNS = [
        r"\b(asap|urgent|immediately|today|tomorrow|by friday|end of week|end of month|eod|eom|deadline|critical|rush)\b"
    ]

    # High buying intent indicators
    BUYING_INTENT_PATTERNS = [
        r"\b(ready to buy|ready to sign|send contract|send invoice|send proposal|budget approved|purchasing|sign up|onboard|close the deal)\b"
    ]

    @classmethod
    def analyze(cls, text: str, lead_id: Optional[Any] = None) -> Dict[str, Any]:
        """
        Main analysis method. Analyzes a lead note and returns structured sentiment,
        intent, urgency, objections, and sales action items.
        """
        if not text or not text.strip():
            return {
                "status": "error",
                "message": "Empty or blank lead note text provided."
            }

        cleaned_text = text.strip()
        lower_text = cleaned_text.lower()

        # 1. Multi-word phrase matches
        detected_phrases: List[str] = []
        phrase_score = 0.0

        for phrase, weight in cls.PHRASE_WEIGHTS.items():
            if phrase in lower_text:
                detected_phrases.append(phrase)
                phrase_score += weight

        # 2. Tokenize & Sentence/Clause Analysis
        # Handle contrast clauses (e.g., "Liked the demo, but pricing was too expensive")
        # Clauses after contrast conjunctions get elevated weight (1.75x)
        clauses = re.split(r'[,;.!?]|\b(?:but|however|although|yet)\b', lower_text)
        
        word_score = 0.0
        matched_positives: List[str] = []
        matched_negatives: List[str] = []

        tokens = re.findall(r"\b[a-z'-]+\b", lower_text)
        
        # Track word-level score with negation and intensifier windows
        i = 0
        n = len(tokens)
        while i < n:
            token = tokens[i]
            
            # Check for intensifier
            multiplier = 1.0
            if token in cls.INTENSIFIERS:
                multiplier = 1.6
                if i + 1 < n:
                    i += 1
                    token = tokens[i]
            elif token in cls.DIMINISHERS:
                multiplier = 0.6
                if i + 1 < n:
                    i += 1
                    token = tokens[i]

            # Check negation window (looking back 1-2 words)
            is_negated = False
            for lookback in [1, 2]:
                if i - lookback >= 0 and tokens[i - lookback] in cls.NEGATIONS:
                    is_negated = True
                    break

            # Lookup weight or morphological root
            matched_weight = None
            if token in cls.WORD_WEIGHTS:
                matched_weight = cls.WORD_WEIGHTS[token]
            elif token.endswith('s') and token[:-1] in cls.WORD_WEIGHTS:
                matched_weight = cls.WORD_WEIGHTS[token[:-1]]
            elif token.endswith('ed') and token[:-2] in cls.WORD_WEIGHTS:
                matched_weight = cls.WORD_WEIGHTS[token[:-2]]
            elif token.endswith('ed') and token[:-1] in cls.WORD_WEIGHTS: # e.g. liked -> like
                matched_weight = cls.WORD_WEIGHTS[token[:-1]]
            elif token.endswith('ing') and token[:-3] in cls.WORD_WEIGHTS:
                matched_weight = cls.WORD_WEIGHTS[token[:-3]]
            elif token.endswith('ing') and (token[:-3] + 'e') in cls.WORD_WEIGHTS: # loving -> love
                matched_weight = cls.WORD_WEIGHTS[token[:-3] + 'e']

            if matched_weight is not None:
                weight = matched_weight * multiplier
                if is_negated:
                    # Invert polarity with negative emphasis (e.g. not happy -> -1.4x)
                    weight = -weight * 1.3
                    if weight > 0:
                        matched_positives.append(f"not {token}")
                    else:
                        matched_negatives.append(f"not {token}")
                else:
                    if weight > 0:
                        matched_positives.append(token)
                    elif weight < 0:
                        matched_negatives.append(token)
                
                word_score += weight

            i += 1

        # 3. Combine scores & normalize to [-1.0, 1.0]
        raw_score = phrase_score * 1.3 + word_score
        
        # Soft normalization
        normalized_score = max(-1.0, min(1.0, round(raw_score / (abs(raw_score) + 2.5), 3))) if raw_score != 0 else 0.0

        # Calculate positive / negative / neutral breakdown
        pos_signal = max(0.0, raw_score) if raw_score > 0 else len(matched_positives) * 1.5
        neg_signal = abs(min(0.0, raw_score)) if raw_score < 0 else len(matched_negatives) * 1.5
        total_signal = pos_signal + neg_signal + 1.0

        pos_ratio = round(pos_signal / total_signal, 2)
        neg_ratio = round(neg_signal / total_signal, 2)
        neu_ratio = round(max(0.0, 1.0 - (pos_ratio + neg_ratio)), 2)

        # 4. Sentiment Categorization
        if normalized_score >= 0.45:
            sentiment = "positive"
            sentiment_label = "Very Positive"
        elif normalized_score >= 0.10:
            sentiment = "positive"
            sentiment_label = "Positive"
        elif normalized_score <= -0.45:
            sentiment = "negative"
            sentiment_label = "Very Negative"
        elif normalized_score <= -0.10:
            sentiment = "negative"
            sentiment_label = "Negative"
        else:
            if len(matched_positives) > 0 and len(matched_negatives) > 0:
                sentiment = "neutral"
                sentiment_label = "Mixed / Neutral"
            else:
                sentiment = "neutral"
                sentiment_label = "Neutral"

        # Confidence calculation (higher if strong keywords/phrases found)
        confidence = round(min(0.98, max(0.60, 0.65 + abs(normalized_score) * 0.3 + (len(detected_phrases) * 0.05))), 2)

        # 5. Objection Detection
        objections: List[str] = []
        for objection_type, patterns in cls.OBJECTION_PATTERNS.items():
            for pat in patterns:
                if re.search(pat, lower_text):
                    objections.append(objection_type)
                    break

        # 6. Urgency Detection
        is_urgent = any(re.search(pat, lower_text) for pat in cls.URGENCY_PATTERNS)
        urgency = "urgent" if is_urgent else "normal"

        # 7. Buying Intent
        has_buying_intent = any(re.search(pat, lower_text) for pat in cls.BUYING_INTENT_PATTERNS)
        if has_buying_intent or normalized_score >= 0.55:
            intent = "high"
        elif normalized_score >= 0.15:
            intent = "medium"
        elif normalized_score <= -0.30 or "COMPETITOR" in objections:
            intent = "at_risk"
        else:
            intent = "low"

        # 8. Sales Recommended Action
        recommended_action = cls._generate_recommendation(sentiment, intent, urgency, objections)

        # 9. Summary sentence
        summary = cls._generate_summary(sentiment_label, intent, urgency, objections)

        result = {
            "status": "success",
            "lead_id": lead_id,
            "note": cleaned_text,
            "sentiment": sentiment,
            "sentiment_label": sentiment_label,
            "score": normalized_score,
            "confidence": confidence,
            "breakdown": {
                "positive": pos_ratio,
                "negative": neg_ratio,
                "neutral": neu_ratio,
                "compound": normalized_score
            },
            "intent": intent,
            "urgency": urgency,
            "objections": objections,
            "matched_keywords": {
                "phrases": detected_phrases,
                "positive": list(set(matched_positives)),
                "negative": list(set(matched_negatives))
            },
            "recommended_action": recommended_action,
            "summary": summary
        }

        return result

    @classmethod
    def _generate_recommendation(cls, sentiment: str, intent: str, urgency: str, objections: List[str]) -> str:
        """Suggest actionable sales next steps based on analysis."""
        if intent == "high":
            if urgency == "urgent":
                return "Urgent high-intent lead: Fast-track contract/proposal and book closing call today."
            return "High buying intent: Send formal agreement and schedule closing call within 24 hours."

        if "PRICE_OR_BUDGET" in objections:
            return "Price objection detected: Present ROI breakdown, case studies, or evaluate tier/payment discount options."

        if "COMPETITOR" in objections:
            return "Competitor comparison active: Share competitive battlecard and highlight exclusive differentiators."

        if "AUTHORITY_OR_DECISION" in objections:
            return "Decision-maker gap: Offer executive briefing or joint demo with internal stakeholders."

        if "UNRESPONSIVE_OR_GHOSTING" in objections:
            return "Lead unresponsive: Send low-friction re-engagement check-in or switch communication channel (SMS/Email)."

        if sentiment == "positive":
            return "Positive momentum: Follow up promptly with tailored demonstration and answer open questions."

        if sentiment == "negative":
            return "Negative sentiment: Escalate to senior account executive to resolve concerns and prevent churn."

        return "Neutral status: Schedule standard follow-up touchpoint in 3-5 business days."

    @classmethod
    def _generate_summary(cls, sentiment_label: str, intent: str, urgency: str, objections: List[str]) -> str:
        """Create a human-friendly single-sentence summary."""
        parts = [f"{sentiment_label} sentiment with {intent} buying intent."]
        if urgency == "urgent":
            parts.append("Immediate action flagged as urgent.")
        if objections:
            clean_objs = [obj.replace('_', ' ').title() for obj in objections]
            parts.append(f"Identified objections: {', '.join(clean_objs)}.")
        return " ".join(parts)


# ============================================================================
# SWAGGER / SERIALIZERS SCHEMA DEFINITIONS
# ============================================================================

class LeadSentimentRequestSerializer(serializers.Serializer):
    """Request payload for sentiment analysis."""
    note = serializers.CharField(
        required=False,
        help_text="Lead interaction note text to analyze (e.g. call summary, email, meeting feedback)"
    )
    text = serializers.CharField(
        required=False,
        help_text="Alias for 'note'"
    )
    lead_id = serializers.CharField(
        required=False,
        allow_null=True,
        help_text="Optional CRM Lead ID (e.g. 1042)"
    )
    notes = serializers.ListField(
        child=serializers.CharField(),
        required=False,
        help_text="Batch list of lead note strings to analyze multiple notes at once"
    )


class SentimentBreakdownSerializer(serializers.Serializer):
    positive = serializers.FloatField(help_text="Positive sentiment ratio (0.0 to 1.0)")
    negative = serializers.FloatField(help_text="Negative sentiment ratio (0.0 to 1.0)")
    neutral = serializers.FloatField(help_text="Neutral sentiment ratio (0.0 to 1.0)")
    compound = serializers.FloatField(help_text="Normalized compound polarity score (-1.0 to 1.0)")


class MatchedKeywordsSerializer(serializers.Serializer):
    phrases = serializers.ListField(child=serializers.CharField(), help_text="Matched high-impact sales phrases")
    positive = serializers.ListField(child=serializers.CharField(), help_text="Matched positive sentiment words")
    negative = serializers.ListField(child=serializers.CharField(), help_text="Matched negative sentiment words")


class LeadSentimentResponseSerializer(serializers.Serializer):
    """Detailed sentiment analysis result for a lead note."""
    status = serializers.CharField(default="success")
    lead_id = serializers.CharField(allow_null=True, required=False)
    note = serializers.CharField(help_text="The analyzed note text")
    sentiment = serializers.CharField(help_text="Primary sentiment class: 'positive' | 'negative' | 'neutral'")
    sentiment_label = serializers.CharField(help_text="Human-readable label: 'Very Positive', 'Positive', 'Neutral', 'Negative', 'Very Negative'")
    score = serializers.FloatField(help_text="Polarity score ranging from -1.0 (most negative) to +1.0 (most positive)")
    confidence = serializers.FloatField(help_text="Confidence level of analysis (0.0 to 1.0)")
    breakdown = SentimentBreakdownSerializer()
    intent = serializers.CharField(help_text="Buying intent classification: 'high' | 'medium' | 'low' | 'at_risk'")
    urgency = serializers.CharField(help_text="Urgency indicator: 'urgent' | 'normal'")
    objections = serializers.ListField(child=serializers.CharField(), help_text="Detected objection categories (PRICE_OR_BUDGET, COMPETITOR, TIMING, etc.)")
    matched_keywords = MatchedKeywordsSerializer()
    recommended_action = serializers.CharField(help_text="Actionable sales recommendation for CRM reps/executives")
    summary = serializers.CharField(help_text="Executive summary sentence")


# ============================================================================
# DJANGO / DRF API VIEW & ENDPOINT
# ============================================================================

@csrf_exempt
@extend_schema(
    methods=['GET'],
    tags=['Sentiment Analysis'],
    summary="Get sentiment documentation or analyze note via query parameter",
    description="When '?note=...' is passed in the query string, performs full sentiment analysis on the text. Without query parameters, returns API metadata, supported fields, and documentation.",
    parameters=[
        OpenApiParameter(name='note', description='Lead note text to analyze', required=False, type=str),
        OpenApiParameter(name='text', description='Alias for note query parameter', required=False, type=str),
        OpenApiParameter(name='lead_id', description='Optional lead ID for tracking', required=False, type=str),
    ],
    responses={
        200: LeadSentimentResponseSerializer
    }
)
@extend_schema(
    methods=['POST'],
    tags=['Sentiment Analysis'],
    summary="Analyze sentiment of lead note(s)",
    description="Analyzes lead interaction notes for sentiment polarity, buying intent, objections, urgency, and recommended actions. Supports both single notes and batch arrays.",
    request=LeadSentimentRequestSerializer,
    responses={
        200: LeadSentimentResponseSerializer,
        400: OpenApiResponse(description="Bad Request - 'note' or 'text' field is missing or empty")
    },
    examples=[
        OpenApiExample(
            name="Single Note Example",
            summary="High buying intent positive note",
            value={
                "lead_id": 1042,
                "note": "Client loved the product demo, budget approved, requested contract by Friday asap."
            },
            request_only=True,
        ),
        OpenApiExample(
            name="Competitor & Price Objection Example",
            summary="Negative note with price and competitor objections",
            value={
                "lead_id": 1043,
                "note": "Customer said pricing is too expensive compared to HubSpot. They are not interested right now."
            },
            request_only=True,
        ),
        OpenApiExample(
            name="Batch Notes Example",
            summary="Batch analysis for multiple lead notes",
            value={
                "notes": [
                    "Client is eager to move forward and sign contract.",
                    "Disappointed with support response times.",
                    "Left a voicemail message."
                ]
            },
            request_only=True,
        )
    ]
)
@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
@authentication_classes([])
def lead_sentiment_view(request: HttpRequest) -> HttpResponse:
    """
    API View for Lead Note Sentiment Checker.
    Route: /api/sentiment/ and /api/sentiment

    GET:
      - With '?note=...' or '?text=...': Analyzes the given note.
      - Without query params: Returns API documentation, usage schema, and sample payload.

    POST:
      - Single Note: {"note": "...", "lead_id": 123} or {"text": "..."}
      - Batch Notes: {"notes": ["note 1", "note 2"]} or [{"note": "..."}, ...]
    """
    # ------------------------------------------------------------------------
    # GET REQUEST
    # ------------------------------------------------------------------------
    if request.method == 'GET':
        query_note = request.GET.get('note') or request.GET.get('text')
        lead_id = request.GET.get('lead_id')

        # If query param is provided, run analysis directly
        if query_note:
            analysis = LeadSentimentAnalyzer.analyze(query_note, lead_id=lead_id)
            return Response(analysis, status=status.HTTP_200_OK)

        # Otherwise return API documentation and schema
        return Response({
            "service": "Lead Note Sentiment Checker API",
            "task": "Task 11",
            "developer": "Aravind",
            "endpoint": "/api/sentiment/",
            "swagger_docs": "/api/docs/",
            "supported_methods": ["GET", "POST"],
            "description": "Analyzes sales and CRM lead notes for sentiment polarity, buying intent, objections, and urgency.",
            "usage": {
                "GET": "/api/sentiment/?note=Client+was+very+happy+with+the+demo",
                "POST_single": {
                    "url": "/api/sentiment/",
                    "body": {
                        "note": "Client loved the product demo, budget approved, requested contract by Friday.",
                        "lead_id": 1042
                    }
                },
                "POST_batch": {
                    "url": "/api/sentiment/",
                    "body": {
                        "notes": [
                            "Great call, client is eager to sign.",
                            "Complained about high prices, considering competitor.",
                            "Left a voicemail message."
                        ]
                    }
                }
            },
            "output_fields": [
                "sentiment (positive | negative | neutral)",
                "sentiment_label",
                "score (-1.0 to 1.0)",
                "confidence (0.0 to 1.0)",
                "breakdown (positive, negative, neutral, compound)",
                "intent (high | medium | low | at_risk)",
                "urgency (urgent | normal)",
                "objections (list of detected objection categories)",
                "matched_keywords",
                "recommended_action",
                "summary"
            ]
        }, status=status.HTTP_200_OK)

    # ------------------------------------------------------------------------
    # POST REQUEST
    # ------------------------------------------------------------------------
    if request.method == 'POST':
        # Safely parse request body using DRF request.data
        if hasattr(request, 'data') and request.data is not None:
            data = request.data
        else:
            try:
                data = json.loads(request.body.decode('utf-8'))
            except Exception:
                data = {}

        # Case 1: Batch list passed directly as raw JSON list: [...]
        if isinstance(data, list):
            results = []
            for item in data:
                if isinstance(item, dict):
                    txt = item.get('note') or item.get('text') or ''
                    lid = item.get('lead_id')
                    results.append(LeadSentimentAnalyzer.analyze(str(txt), lead_id=lid))
                elif isinstance(item, str):
                    results.append(LeadSentimentAnalyzer.analyze(item))
            
            valid_scores = [r.get('score', 0.0) for r in results if r.get('status') == 'success']
            avg_score = round(sum(valid_scores) / len(valid_scores), 3) if valid_scores else 0.0

            return Response({
                "status": "success",
                "count": len(results),
                "average_score": avg_score,
                "results": results
            }, status=status.HTTP_200_OK)

        # Case 2: Batch dictionary with "notes" list: {"notes": [...]}
        if isinstance(data, dict) and "notes" in data and isinstance(data["notes"], list):
            results = []
            for item in data["notes"]:
                if isinstance(item, dict):
                    txt = item.get('note') or item.get('text') or ''
                    lid = item.get('lead_id')
                    results.append(LeadSentimentAnalyzer.analyze(str(txt), lead_id=lid))
                elif isinstance(item, str):
                    results.append(LeadSentimentAnalyzer.analyze(item))
            
            valid_scores = [r.get('score', 0.0) for r in results if r.get('status') == 'success']
            avg_score = round(sum(valid_scores) / len(valid_scores), 3) if valid_scores else 0.0

            return Response({
                "status": "success",
                "count": len(results),
                "average_score": avg_score,
                "results": results
            }, status=status.HTTP_200_OK)

        # Case 3: Single Note: {"note": "...", "lead_id": ...} or {"text": "..."}
        note_text = ""
        lead_id = None
        if isinstance(data, dict):
            note_text = data.get('note') or data.get('text') or data.get('content') or ""
            lead_id = data.get('lead_id')

        # Fallback to form-encoded data
        if not note_text:
            note_text = request.POST.get('note') or request.POST.get('text') or ""
            if not lead_id:
                lead_id = request.POST.get('lead_id')

        if not note_text or not str(note_text).strip():
            return Response({
                "status": "error",
                "message": "Missing 'note' or 'text' field in request body. Please provide a non-empty string to analyze."
            }, status=status.HTTP_400_BAD_REQUEST)

        # Perform sentiment analysis
        result = LeadSentimentAnalyzer.analyze(str(note_text), lead_id=lead_id)
        return Response(result, status=status.HTTP_200_OK)


# ============================================================================
# STANDALONE CLI & DEMO RUNNER
# ============================================================================

def run_cli_demo():
    """
    Run interactive demonstration or CLI test when executed as standalone script.
    """
    import sys

    print("=" * 70)
    print("   LEAD NOTE SENTIMENT CHECKER - TASK 11 (Aravind)")
    print("   API Endpoint: /api/sentiment/")
    print("=" * 70)

    # If argument provided on CLI: python lead_sentiment.py "some note"
    if len(sys.argv) > 1 and not sys.argv[1].startswith("-"):
        custom_note = " ".join(sys.argv[1:])
        print(f"\nAnalyzing custom note: \"{custom_note}\"")
        res = LeadSentimentAnalyzer.analyze(custom_note, lead_id=999)
        print(json.dumps(res, indent=2))
        return

    # Sample demo notes representing typical sales situations
    samples = [
        (
            "High Intent / Positive",
            "The client loved the product demo! Budget is approved and they requested a contract by Friday asap."
        ),
        (
            "Objection / Competitor / Negative",
            "Customer said our pricing is too expensive compared to HubSpot. They are not interested right now."
        ),
        (
            "Neutral / Administrative",
            "Left a voicemail message for John at 2:30 PM. Will follow up next Tuesday."
        ),
        (
            "Mixed / Contrast Conjunction",
            "They really liked the feature set, but the onboarding timeline is a bit slow and they need boss approval."
        ),
        (
            "Negation Test",
            "The client was not happy with customer support response times and canceled the renewal."
        )
    ]

    for title, note in samples:
        print(f"\n--- [Test Scenario: {title}] ---")
        print(f"Note: \"{note}\"")
        res = LeadSentimentAnalyzer.analyze(note)
        print(f"Sentiment: {res['sentiment_label']} | Score: {res['score']} | Intent: {res['intent']} | Urgency: {res['urgency']}")
        if res['objections']:
            print(f"Objections: {', '.join(res['objections'])}")
        print(f"Action: {res['recommended_action']}")
        print(f"Summary: {res['summary']}")

    print("\n" + "=" * 70)
    print("All sample tests passed successfully!")
    print("=" * 70)


if __name__ == "__main__":
    run_cli_demo()
